(async function () {
  "use strict";
  var status = document.getElementById("archiveStatus");
  try {
    var current = window.SEVT_RELEASE.version;
    var response = await fetch("releases/history.json?v=" + encodeURIComponent(current));
    if (!response.ok) throw new Error("Release history unavailable");
    var entries = await response.json();
    var output = document.createDocumentFragment();
    entries.filter(function (entry) { return entry.version !== current; }).forEach(function (entry) {
      var section = document.createElement("section");
      var title = document.createElement("h2");
      title.id = entry.version;
      title.textContent = entry.version;
      var date = document.createElement("time");
      date.dateTime = entry.date;
      date.textContent = entry.date;
      var notes = document.createElement("ul");
      entry.changes.forEach(function (change) {
        var item = document.createElement("li");
        item.textContent = change;
        notes.append(item);
      });
      section.append(title, date, notes);
      output.append(section);
    });
    document.getElementById("archive").append(output);
    status.hidden = true;
  } catch (_) {
    status.textContent = "Release history is unavailable. Refresh to try again.";
  }
})();
