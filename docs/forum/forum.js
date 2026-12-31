$(function () {
    var SITE = 'https://foxboxforum.bkd.lol';
    var view = 0;   // lets us ignore responses for a page we've left

    function userName(res, item) {
        var ref = item.relationships && item.relationships.user && item.relationships.user.data;
        var user = ref && $.grep(res.included || [], function (x) {
            return x.type === 'users' && x.id === ref.id;
        })[0];
        return user ? user.attributes.displayName : '[deleted]';
    }

    function load(url, render) {
        var current = view;
        $('#more').addClass('hide').off('click');

        var token = sessionStorage.getItem('token');
        $.ajax({
            url: url,
            dataType: 'json',
            headers: token ? { Authorization: 'Token ' + token } : {}
        }).done(function (res) {
            if (current !== view) return;
            render(res);
            if (res.links && res.links.next) {
                $('#more').removeClass('hide').one('click', function () {
                    load(res.links.next, render);
                });
            }
        }).fail(function (xhr) {
            if (xhr.status === 401 && sessionStorage.getItem('token')) {
                sessionStorage.removeItem('token');   // expired
                return location.reload();
            }
            if (current !== view) return;
            $('<div class="alert alert-error">').text('Could not reach the forum.').appendTo('#content');
        });
    }

    function showTopics() {
        $('#heading').text('Forum');
        var $table = $('<table class="table table-striped table-bordered">')
            .append('<thead><tr><th>Topic</th><th>Started by</th><th>Replies</th>' +
                '<th>Participants</th></tr></thead><tbody></tbody>')
            .appendTo('#content');

        load(SITE + '/api/discussions?sort=-lastPostedAt&include=user', function (res) {
            $.each(res.data, function (i, d) {
                var a = d.attributes;
                var $link = $('<a>').attr('href', '#' + a.slug).text(a.title);

                $('<tr>')
                    .append($('<td>').append($link))
                    .append($('<td>').text(userName(res, d)))
                    .append($('<td>').text(Math.max(a.commentCount - 1, 0)))
                    .append($('<td>').text(a.viewCount || 0))
                    .append($('<td>').text(a.participantCount || 0))
                    .appendTo($table.find('tbody'));
            });
        });
    }

    function showThread(slug) {
        var id = parseInt(slug, 10);
        var current = view;
        $('#heading').text('Loading…');

        $.getJSON(SITE + '/api/discussions/' + id).done(function (res) {
            if (current !== view) return;
            var a = res.data.attributes;
            var stats = ' ' + Math.max(a.commentCount - 1, 0) + ' replies';
            $('#heading').text(a.title).append($('<small>').text(stats));
        }).fail(function () {
            if (current === view) $('#heading').text('Topic unavailable');
        });

        load(SITE + '/api/posts?filter[discussion]=' + id + '&filter[type]=comment&sort=number&include=user,likes', function (res) {
            $.each(res.data, function (i, p) {
                var date = new Date(p.attributes.createdAt).toLocaleString();
                var count = p.attributes.likesCount || 0;
                var userId = sessionStorage.getItem('userId');
                var liked = !!sessionStorage.getItem('token') &&
                    $.grep((p.relationships.likes || {}).data || [], function (u) {
                        return u.id === userId;
                    }).length > 0;

                $('<div class="well">')
                    .append($('<p>').append($('<strong>').text(userName(res, p)))
                        .append(document.createTextNode(' · ' + date)))
                    .append($('<div class="post-body">').html(p.attributes.contentHtml))
                    .append($('<button type="button" class="btn btn-mini like-btn">')
                        .toggleClass('btn-primary', liked)
                        .text('Like (' + count + ')')
                        .data({ post: p.id, liked: liked, count: count }))
                    .append($('<button type="button" class="btn btn-mini pull-right reply-btn">Reply</button>')
                        .data({ post: p.id, name: userName(res, p) }))
                    .appendTo('#content');
            });
        });
    }

    function route() {
        var slug = location.hash.slice(1);
        view++;
        $('#content').empty();
        if (parseInt(slug, 10)) showThread(slug);
        else showTopics();
        window.scrollTo(0, 0);
    }

    $(window).on('hashchange', route);
    route();
});
