/* Share a table by its code. Passwords never leave the browser. */
(function (root) {
  const REV_KEY = "monopolyContractRev";

  function cleanCode(raw) {
    return String(raw || "").trim().toUpperCase();
  }

  async function getTable(raw) {
    const code = cleanCode(raw);
    if (!/^[A-Z0-9]{4}$/.test(code)) return null;
    let response;
    try {
      response = await fetch("/api/tables/" + code, { cache: "no-store" });
    } catch (error) {
      throw new Error("Other phones cannot be reached from this page.");
    }
    if (response.status === 404) return null;
    if (!response.ok) throw new Error("Other phones cannot be reached from this page.");
    return response.json();
  }

  async function putTable(code, rev, slice) {
    let response;
    try {
      response = await fetch("/api/tables/" + code, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rev: rev, slice: slice }),
      });
    } catch (error) {
      throw new Error("Other phones cannot see this table yet.");
    }
    const body = await response.json().catch(function () { return {}; });
    if (response.status === 409) return { conflict: true, rev: body.rev, slice: body.slice };
    if (!response.ok) throw new Error("Other phones cannot see this table yet.");
    return body;
  }

  function bind(store, render) {
    store.roomRev = 0;
    let holds = 0;
    let chain = Promise.resolve();

    function remember() {
      if (!store.table) {
        try { localStorage.removeItem(REV_KEY); } catch (error) { /* private mode */ }
        return;
      }
      try {
        localStorage.setItem(REV_KEY, JSON.stringify({ code: store.table.code, rev: store.roomRev }));
      } catch (error) { /* a private browser keeps the table for this visit */ }
    }

    try {
      const saved = JSON.parse(localStorage.getItem(REV_KEY) || "null");
      if (saved && store.table && saved.code === store.table.code) store.roomRev = saved.rev || 0;
    } catch (error) { /* ignore a bad revision */ }

    function ended() {
      store.roomRev = 0;
      if (store.me) {
        store.dropTable();
        store.banner = "That code is open again.";
      }
      remember();
      render();
    }

    async function push(quiet, slice, retry) {
      if (!slice || !slice.table) return;
      const rev = store.roomRev || 0;
      const result = await putTable(slice.table.code, rev, slice);
      if (result.released) {
        store.departedId = null;
        store.roomRev = 0;
        remember();
        return;
      }
      if (result.conflict) {
        if (!result.slice) {
          store.departedId = null;
          ended();
          return;
        }
        store.installSlice(result.slice);
        store.roomRev = result.rev || 0;
        remember();
        if (store.departedId && !retry) {
          const seat = store.db.seats.find(function (item) { return item.id === store.departedId; });
          if (seat && !seat.removed) {
            seat.removed = true;
            store.save(true);
            return push(true, store.exportSlice(seat.tableId), true);
          }
        }
        store.departedId = null;
        if (!quiet) store.banner = rev === 0 ? "That code is already used." : "The table changed. Try that again.";
        render();
        return;
      }
      store.departedId = null;
      store.roomRev = result.rev;
      remember();
    }

    store.afterSave = function (slice) {
      const quiet = !!store.quietSync;
      holds += 1;
      chain = chain.then(function () {
        return push(quiet, slice);
      }).catch(function (error) {
        store.banner = error.message || String(error);
        render();
      }).then(function () {
        holds -= 1;
      });
    };

    async function pull() {
      if (holds > 0 || !store.table) return;
      const remote = await getTable(store.table.code);
      if (holds > 0) return;
      if (!remote) {
        ended();
        return;
      }
      if (remote.rev === store.roomRev) return;
      store.installSlice(remote.slice);
      store.roomRev = remote.rev;
      remember();
      render();
    }

    setInterval(function () {
      pull().catch(function () {});
    }, 1000);
    if (store.table) pull().catch(function () {});

    root.TableSync.settled = function () { return chain; };
  }

  root.TableSync = { getTable: getTable, putTable: putTable, bind: bind, settled: function () { return Promise.resolve(); } };
})(typeof globalThis !== "undefined" ? globalThis : this);
