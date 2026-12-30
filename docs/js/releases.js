$(function () {
    var $select = $('#release-select');
    var $checks = $('#prerelease-check, #snapshot-check');
    var $links = $('#download-link, #github-link');
    var fallback = 'https://github.com/bakedb/FoxBox/releases';
    var allReleases = [];

    function isSnapshot(r) {
        return /^\d{2}w\d{2}[a-z]$/.test(r.tag_name);
    }

    function showReleases() {
        var includePre = $('#prerelease-check').is(':checked');
        var includeSnap = $('#snapshot-check').is(':checked');

        var releases = $.grep(allReleases, function (r) {
            // Check snapshots first, since they're also marked as prereleases
            if (isSnapshot(r)) return includeSnap;
            if (r.prerelease) return includePre;
            return true;
        });

        $select.empty().prop('disabled', !releases.length);

        if (!releases.length) {
            $select.html('<option>No releases to show</option>');
            $links.attr('href', fallback);
            return;
        }

        $.each(releases, function (i, release) {
            var jar = $.grep(release.assets, function (a) {
                return /\.jar$/i.test(a.name);
            })[0];
            var label = release.name || release.tag_name;

            if (release.prerelease && !isSnapshot(release)) {
                label += ' (prerelease)';
            }

            $('<option>')
                .text(label)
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
            // Newest first
            allReleases = releases.sort(function (a, b) {
                return b.published_at.localeCompare(a.published_at);
            });
            showReleases();
            $checks.change(showReleases);
        })
        .fail(function () {
            $select.html('<option>Could not load releases</option>');
        });
});
