$(function () {
    var $select = $('#release-select');
    var $check = $('#prerelease-check');
    var $links = $('#download-link, #github-link');
    var fallback = 'https://github.com/bakedb/FoxBox/releases';
    var allReleases = [];

    function showReleases() {
        var includePre = $check.is(':checked');
        var releases = $.grep(allReleases, function (r) {
            return includePre || !r.prerelease;
        });

        $select.empty().prop('disabled', !releases.length);

        if (!releases.length) {
            $select.html('<option>No releases to show</option>');
            $links.attr('href', fallback);
            return;
        }

        $.each(releases, function (i, release) {
            // Use the first .jar attached to the release, if there is one
            var jar = $.grep(release.assets, function (a) {
                return /\.jar$/i.test(a.name);
            })[0];
            var label = release.name || release.tag_name;

            $('<option>')
                .text(release.prerelease ? label + ' (prerelease)' : label)
                .data('download', jar ? jar.browser_download_url : release.html_url)
                .data('page', release.html_url)
                .appendTo($select);
        });

        $select.change();
    }

    $select.change(function () {
        var $option = $select.find('option:selected');
        $('#download-link').attr('href', $option.data('download'));
        $('#github-link').attr('href', $option.data('page'));
    });

    $.getJSON('releases.json')
        .done(function (releases) {
            allReleases = releases;
            showReleases();
            $check.change(showReleases);
        })
        .fail(function () {
            $select.html('<option>Could not load releases</option>');
        });
});
