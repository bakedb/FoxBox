$(function () {
    var API = 'https://foxboxforum.bkd.lol/api';

    function send(path, body) {
        var token = sessionStorage.getItem('token');
        return $.ajax({
            url: API + path,
            method: 'POST',
            contentType: 'application/json',
            data: JSON.stringify(body),
            headers: token ? { Authorization: 'Token ' + token } : {}
        });
    }

    function fail(xhr) {
        if (xhr.status === 401 && sessionStorage.getItem('token')) {
            sessionStorage.removeItem('token');
            render();
            alert('Your session expired. Please log in again.');
            return;
        }
        var errors = xhr.responseJSON && xhr.responseJSON.errors;
        alert(errors ? $.map(errors, function (e) { return e.detail || e.code; }).join('\n')
            : 'Request failed.');
    }

    function makeForm(title, fields, button, onSubmit) {
        var $form = $('<form class="well">').append($('<h4>').text(title));
        $.each(fields, function (i, f) {
            $(f[1] === 'textarea' ? '<textarea rows="5">' : '<input type="' + f[1] + '">')
                .attr({ name: f[0], placeholder: f[0], required: true })
                .addClass('input-block-level')
                .appendTo($form);
        });
        $('<button type="submit" class="btn btn-primary">').text(button).appendTo($form);

        return $form.on('submit', function (e) {
            e.preventDefault();
            var values = {};
            $.each($form.serializeArray(), function (i, x) { values[x.name] = x.value; });
            var $button = $form.find('button').prop('disabled', true);
            onSubmit(values, $form).fail(fail).always(function () {
                $button.prop('disabled', false);
            });
        });
    }

    function login(name, password) {
        return send('/token', { identification: name, password: password }).done(function (res) {
            sessionStorage.setItem('token', res.token);
            sessionStorage.setItem('userId', res.userId);
            render();
            $(window).trigger('hashchange');
        });
    }

    function addUpload($form) {
        var $file = $('<input type="file" accept="image/jpeg,image/png,image/gif,image/webp">');
        var $submit = $form.find('button[type=submit]').before($file);

        $file.on('change', function () {
            if (!this.files.length) return;
            var data = new FormData();
            data.append('files[]', this.files[0]);
            $submit.prop('disabled', true);

            $.ajax({
                url: API + '/fof/upload',
                method: 'POST',
                data: data,
                processData: false,
                contentType: false,
                headers: { Authorization: 'Token ' + sessionStorage.getItem('token') }
            }).done(function (res) {
                var $text = $form.find('textarea');
                $text.val($text.val() + '\n' + res.data[0].attributes.bbcode + '\n');
                $file.val('');
            }).fail(fail).always(function () {
                $submit.prop('disabled', false);
            });
        });
        return $form;
    }

    $('#content').on('click', '.like-btn', function () {
        if (!sessionStorage.getItem('token')) return alert('Log in to like posts.');

        var $button = $(this).prop('disabled', true);
        var id = String($button.data('post'));
        var liked = !$button.data('liked');

        $.ajax({
            url: API + '/posts/' + id,
            method: 'PATCH',
            contentType: 'application/json',
            headers: { Authorization: 'Token ' + sessionStorage.getItem('token') },
            data: JSON.stringify({ data: { type: 'posts', id: id, attributes: { isLiked: liked } } })
        }).done(function (res) {
            var count = res.data.attributes.likesCount;
            if (count === undefined) count = $button.data('count') + (liked ? 1 : -1);
            $button.data({ liked: liked, count: count })
                .toggleClass('btn-primary', liked)
                .text('Like (' + count + ')');
        }).fail(fail).always(function () {
            $button.prop('disabled', false);
        });
    });

    function renderCompose() {
        var $compose = $('#compose').empty();
        var id = parseInt(location.hash.slice(1), 10);
        if (!sessionStorage.getItem('token')) return;

        var $form;

        if (id) {
            $form = makeForm('Reply', [['Message', 'textarea']], 'Post reply', function (v) {
                return send('/posts', { data: {
                        type: 'posts',
                        attributes: { content: v.Message },
                        relationships: { discussion: { data: { type: 'discussions', id: String(id) } } }
                    } }).done(function () {
                    $(window).trigger('hashchange');   // reload the thread
                });
            });
        } else {
            $form = makeForm('New topic', [['Title', 'text'], ['Message', 'textarea']], 'Create topic', function (v) {
                return send('/discussions', { data: {
                        type: 'discussions',
                        attributes: { title: v.Title, content: v.Message }
                    } }).done(function (res) {
                    location.hash = res.data.attributes.slug;
                });
            });
        }

        addUpload($form).appendTo($compose);
    }

    function render() {
        var loggedIn = !!sessionStorage.getItem('token');
        var $box = $('#drawer-content').empty();

        $('#drawer').hide();
        $('#drawer-tab').text(loggedIn ? 'Log Out' : 'Log In');

        if (!loggedIn) {
            makeForm('Log in', [['Username', 'text'], ['Password', 'password']], 'Log in', function (v) {
                return login(v.Username, v.Password);
            }).appendTo($('<div class="span6">').appendTo($box));

            makeForm('Create account',
                [['Username', 'text'], ['Email', 'email'], ['Password', 'password']],
                'Sign up',
                function (v) {
                    return send('/users', { data: {
                            type: 'users',
                            attributes: { username: v.Username, email: v.Email, password: v.Password }
                        } }).done(function () {
                        login(v.Username, v.Password).fail(fail);
                    });
                }).appendTo($('<div class="span6">').appendTo($box));
        }
        renderCompose();
    }

    $('#drawer-tab').on('click', function () {
        if (sessionStorage.getItem('token')) {
            sessionStorage.removeItem('token');
            sessionStorage.removeItem('userId');
            render();
            $(window).trigger('hashchange');
        } else {
            $('#drawer').slideToggle(200);
        }
    });

    $(window).on('hashchange', renderCompose);
    render();
});
