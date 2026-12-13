/* Phone screens from MonopolyContract/MonopolyContractApp.swift. */
(function () {
  const { Catalog, GameStore, GameError, strictInt } = MonopolyContract;
  const store = new GameStore();
  TableSync.bind(store, function () { renderSoon(); });
  const root = document.getElementById("app");
  const tabs = [
    ["market", "Marketplace"],
    ["contracts", "Contracts"],
    ["mine", "My Contract"],
    ["receiving", "Receiving contract"],
    ["agreement", "Contract agreement"],
    ["chat", "Chat"],
  ];

  const ui = {
    tab: "market",
    tabState: null,
    showPhone: false,
    showAdd: false,
    confirmLeave: false,
    askedEnd: "",
    askedStay: "",
    addName: "",
    addColor: "blue",
    username: "",
    password: "",
    createName: "",
    startCode: "",
    joinCode: "",
    joinName: "",
    joinColor: "red",
    looking: false,
    joinMiss: false,
    inLobby: false,
    lastChatCount: -1,
    showNotes: false,
    noteDraft: "",
    noteEditId: null,
    noteContracts: [],
  };
  const LOGIN_KEY = "monopolyContractLogin";
  let lastPlaying = false;
  let tickTimer = null;
  let armedBanner = null;

  function freshTabState() {
    return {
      showPut: false,
      detailId: null,
      editing: false,
      countering: false,
      kind: "property",
      putPicked: [],
      price: "",
      amount: "",
      interest: "",
      details: "",
      wanted: "",
      editPrice: "",
      editDetails: "",
      editWanted: "",
      cash: "",
      equity: "",
      terms: "",
      offerPicked: [],
      picked: [],
      playerId: "",
      showNote: false,
      noteContext: null,
      note: "",
      editingNoteId: null,
      editText: "",
      deletingNoteId: null,
      unsendId: null,
      endingId: null,
      deleteId: null,
      noteDrafts: {},
      privateWith: "",
      draft: "",
    };
  }

  function cap(name) {
    return name ? name.charAt(0).toUpperCase() + name.slice(1) : "";
  }

  function el(tag, attrs) {
    const node = document.createElement(tag);
    const props = attrs || {};
    for (const [key, value] of Object.entries(props)) {
      if (value == null || value === false) continue;
      if (key === "class") node.className = value;
      else if (key === "text") node.textContent = value;
      else if (key === "value" && (tag === "input" || tag === "textarea")) node.value = value;
      else if (key.startsWith("on") && typeof value === "function") node.addEventListener(key.slice(2), value);
      else if (value === true) node.setAttribute(key, "");
      else node.setAttribute(key, String(value));
    }
    if (tag === "button" && !node.hasAttribute("type")) node.type = "button";
    for (let i = 2; i < arguments.length; i++) append(node, arguments[i]);
    return node;
  }

  function append(node, kid) {
    if (kid == null || kid === false) return;
    if (Array.isArray(kid)) {
      kid.forEach((item) => append(node, item));
      return;
    }
    node.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  }

  function fieldFocused() {
    const active = document.activeElement;
    return !!(active && root.contains(active) && (active.tagName === "INPUT" || active.tagName === "TEXTAREA"));
  }

  function textInput(id, value, onValue, extra) {
    return el("input", Object.assign({
      id,
      value,
      autocorrect: "off",
      spellcheck: "false",
      oninput: (event) => { onValue(event.target.value); },
    }, extra || {}));
  }

  function areaInput(id, value, onValue, extra) {
    return el("textarea", Object.assign({
      id,
      value,
      autocorrect: "off",
      spellcheck: "false",
      oninput: (event) => { onValue(event.target.value); },
    }, extra || {}));
  }

  function labeled(title, input) {
    input.setAttribute("aria-label", title);
    return el("div", { class: "field" }, el("div", { class: "label", text: title }), input);
  }

  function green(text, onclick, className) {
    return el("button", { class: "btn-green" + (className ? " " + className : ""), text, onclick });
  }

  function ghost(text, onclick, danger) {
    return el("button", { class: "btn-ghost" + (danger ? " danger" : ""), text, onclick });
  }

  function card(kids, tag, onclick) {
    return el(tag || "div", { class: "card", onclick }, kids);
  }

  function dot(color) {
    return el("span", { class: "dot", style: "background:" + Catalog.playerHex(color) });
  }

  function bar(hex) {
    return el("span", { class: "bar", style: "background:" + hex });
  }

  function bang() {
    return el("span", { class: "bang", text: "!" });
  }

  function run(work) {
    try {
      work();
    } catch (error) {
      store.banner = error.message || String(error);
    }
  }

  function runAsync(work) {
    Promise.resolve().then(work).then(function () { render(); }).catch(function (error) {
      store.banner = error.message || String(error);
      render();
    });
  }

  let lookTimer = null;
  let joinRev = 0;
  function lookUpTable() {
    clearTimeout(lookTimer);
    const code = ui.joinCode;
    if (code.length !== 4) {
      ui.looking = false;
      ui.joinMiss = false;
      joinRev = 0;
      return;
    }
    ui.looking = true;
    lookTimer = setTimeout(function () { refreshJoinCode(code); }, 250);
  }

  function refreshJoinCode(code) {
    const asked = code || ui.joinCode;
    if (asked.length !== 4 || store.playing) return;
    TableSync.getTable(asked).then(function (remote) {
      if (ui.joinCode !== asked || store.playing) return;
      const alive = !!(remote && remote.slice && remote.slice.table);
      const miss = !alive;
      const rev = alive ? remote.rev : 0;
      const changed = ui.looking || ui.joinMiss !== miss || (alive && rev !== joinRev);
      ui.looking = false;
      ui.joinMiss = miss;
      if (alive && rev !== joinRev) {
        joinRev = rev;
        store.installSlice(remote.slice);
        if (!store.table || store.table.code === remote.slice.table.code) store.roomRev = remote.rev;
      }
      if (!alive) joinRev = 0;
      if (changed) {
        if (fieldFocused()) paintJoin();
        else renderSoon();
      }
    }).catch(function () {
      if (ui.joinCode !== asked) return;
      ui.looking = false;
    });
  }

  setInterval(function () {
    if (!store.playing && ui.joinCode.length === 4) refreshJoinCode(ui.joinCode);
  }, 1000);

  function toggle(list, id) {
    const index = list.indexOf(id);
    if (index >= 0) list.splice(index, 1);
    else list.push(id);
  }

  function propertyLines(ids) {
    return ids.map((id) => {
      const property = Catalog.property(id);
      if (!property) return null;
      return el("div", { class: "row" }, bar(property.colorHex), el("strong", { text: property.name }));
    });
  }

  function startTick() {
    if (tickTimer) return;
    let watchEnd = "";
    let watchStay = "";
    tickTimer = setInterval(() => {
      const changed = store.tick();
      const ending = store.incomingExterminate();
      const staying = store.stayContract();
      const endKey = ending ? ending.id + ":" + ending.endRequestedAt : "";
      const stayKey = staying ? staying.id : "";
      if (!changed && endKey === watchEnd && stayKey === watchStay) return;
      watchEnd = endKey;
      watchStay = stayKey;
      renderSoon();
    }, 1000);
  }

  function stopTick() {
    if (!tickTimer) return;
    clearInterval(tickTimer);
    tickTimer = null;
  }

  function resetGateFields() {
    ui.startCode = "";
    ui.joinCode = "";
    ui.joinName = store.account ? store.account.username : "";
    ui.joinColor = "red";
  }

  function armBanner() {
    if (store.banner && store.banner !== armedBanner) {
      armedBanner = store.banner;
      const text = store.banner;
      setTimeout(() => {
        if (store.banner === text) {
          store.banner = null;
          armedBanner = null;
          renderSoon();
        }
      }, 2400);
    }
    if (!store.banner) armedBanner = null;
  }

  let renderQueued = false;

  function renderSoon() {
    if (fieldFocused()) {
      renderQueued = true;
      return;
    }
    render();
  }

  root.addEventListener("focusout", () => {
    if (!renderQueued) return;
    setTimeout(() => {
      if (renderQueued && !fieldFocused()) render();
    }, 0);
  });

  function render() {
    renderQueued = false;
    const playing = !!(store.playing && store.me);
    if (playing && !lastPlaying) {
      ui.tab = "market";
      ui.tabState = freshTabState();
      ui.showPhone = false;
      ui.showAdd = false;
      ui.confirmLeave = false;
      ui.askedEnd = "";
      ui.askedStay = "";
      ui.lastChatCount = -1;
      startTick();
    }
    if (!playing && lastPlaying) {
      stopTick();
      ui.tabState = freshTabState();
      ui.inLobby = false;
      resetGateFields();
    }
    lastPlaying = playing;
    const scrolls = [...document.querySelectorAll("[data-scroll]")].map((node) => [node.dataset.scroll, node.scrollTop]);
    let nodes;
    try {
      nodes = view(playing);
    } catch (error) {
      store.banner = "Reload the page to keep playing.";
      nodes = [el("div", { class: "pad-lg" },
        el("h1", { class: "h-large", text: "Monopoly Contract" }),
        el("p", { text: "Reload the page to keep playing." }),
        green("Reload", () => location.reload())
      )];
    }
    root.replaceChildren(...nodes);
    scrolls.forEach(([key, top]) => {
      const node = root.querySelector('[data-scroll="' + key + '"]');
      if (node) node.scrollTop = top;
    });
    if (playing && ui.tab === "chat") {
      const count = store.messages(ui.tabState.privateWith || null).length;
      if (count !== ui.lastChatCount) {
        ui.lastChatCount = count;
        const node = root.querySelector('[data-scroll="chat"]');
        if (node) requestAnimationFrame(() => { node.scrollTop = node.scrollHeight; });
      }
    }
    armBanner();
  }

  function view(playing) {
    const nodes = [playing && ui.inLobby ? lobby() : (playing ? shell() : gate())];
    if (playing && ui.inLobby) {
      if (ui.confirmLeave) nodes.push(activeDialog());
    } else if (playing) {
      if (ui.showPhone) nodes.push(phoneSheet());
      if (ui.showAdd) nodes.push(addSheet());
      if (ui.showNotes) nodes.push(notesSheet());
      tabSheets().forEach((sheet) => nodes.push(sheet));
      if (showStay()) nodes.push(staySheet());
      if (showEnd()) nodes.push(endSheet());
      const popup = activeDialog();
      if (popup) nodes.push(popup);
    }
    if (store.banner) nodes.push(el("div", { class: "banner", role: "status", text: store.banner }));
    return nodes;
  }

  function loadLogin() {
    try {
      const saved = JSON.parse(localStorage.getItem(LOGIN_KEY) || "null");
      if (!saved || typeof saved !== "object") return;
      if (typeof saved.username === "string") ui.username = saved.username;
      if (typeof saved.password === "string") ui.password = saved.password;
      if (typeof saved.createName === "string") ui.createName = saved.createName;
    } catch (error) { /* a private browser still keeps the account database */ }
  }

  function rememberLogin() {
    try {
      let prior = {};
      try { prior = JSON.parse(localStorage.getItem(LOGIN_KEY) || "{}") || {}; } catch (error) { prior = {}; }
      if (!prior || typeof prior !== "object") prior = {};
      prior.username = ui.username;
      prior.password = ui.password;
      prior.createName = ui.createName;
      localStorage.setItem(LOGIN_KEY, JSON.stringify(prior));
    } catch (error) { /* the account database is unchanged */ }
  }

  function gate() {
    return el("div", { class: "shell" }, el("div", { class: "content", "data-scroll": "gate" }, el("div", { class: "pad-lg" },
      el("p", { class: "kicker", text: "MONOPOLY CONTRACT" }),
      el("h1", { class: "h-large", text: "Monopoly Contract" }),
      el("p", { class: "muted", text: "Make an account or play for fun." }),
      store.me ? green("Continue " + (store.me.displayName || ""), () => { store.continuePlaying(); render(); }) : null,
      el("div", { class: "gate-split" },
        accountCard(),
        el("div", { class: "gate-play" }, joinCard(), startCard())
      )
    )));
  }

  function accountCard() {
    if (store.account) {
      return el("div", { class: "card" },
        el("p", { text: "Signed in as " + store.account.username }),
        ghost("Sign out", () => { store.signOutAccount(); render(); })
      );
    }
    return el("div", { class: "card" },
      labeled("Username", textInput("gate-username", ui.username, (value) => { ui.username = value; rememberLogin(); }, { autocapitalize: "none", autocomplete: "username" })),
      labeled("Password", textInput("gate-password", ui.password, (value) => { ui.password = value; rememberLogin(); }, { type: "password", autocomplete: "current-password" })),
      green("Sign in", () => { rememberLogin(); run(() => store.login(ui.username, ui.password)); render(); }),
      ghost("Create account", () => { rememberLogin(); run(() => store.register(ui.username, ui.password)); render(); })
    );
  }

  function startCard() {
    return el("div", { class: "card" },
      el("h2", { class: "h3", text: "Create a table" }),
      labeled("Username", textInput("gate-create-name", ui.createName, (value) => { ui.createName = value; rememberLogin(); }, { autocapitalize: "words", autocomplete: "nickname", placeholder: "Username" })),
      labeled("Code", textInput("gate-start", ui.startCode, (value) => { ui.startCode = value.slice(0, 4); }, { class: "code", maxlength: "4", autocapitalize: "off", autocomplete: "off", placeholder: "A1B2" })),
      el("p", { class: "fine", text: "4 numbers or letters. A code still in use cannot be created again." }),
      green("Create", () => {
        runAsync(async () => {
          const typed = ui.startCode.trim().toUpperCase();
          if (typed) {
            const existing = await TableSync.getTable(typed);
            if (existing) throw new GameError("That code is already used.");
          }
          store.roomRev = 0;
          store.createTable(typed, ui.createName);
          await TableSync.settled();
          if (!store.table) throw new GameError(store.banner || "That code is already used.");
          const live = await TableSync.getTable(store.table.code);
          const same = live && live.slice && live.slice.table && live.slice.table.id === store.table.id;
          if (!same) {
            store.dropTable();
            throw new GameError("Other phones cannot see this table yet.");
          }
          ui.inLobby = true;
        });
      })
    );
  }

  function joinCard() {
    return el("div", { class: "card" },
      el("h2", { class: "h3", text: "Join a table" }),
      labeled("Code", textInput("gate-join-code", ui.joinCode, (value) => { ui.joinCode = value.slice(0, 4); lookUpTable(); paintJoin(); }, { class: "code", maxlength: "4", autocapitalize: "off", autocomplete: "off", placeholder: "CODE" })),
      el("p", { class: "fine", "data-join-hint": "yes", text: joinHint() }),
      labeled("Name", textInput("gate-join-name", ui.joinName, (value) => { ui.joinName = value; }, { placeholder: store.account?.username || "Player" })),
      el("div", { class: "label", text: "Color" }),
      colorGrid(ui.joinColor, store.takenColors(ui.joinCode), (name) => { ui.joinColor = name; render(); }, "join"),
      green("Join table", () => {
        const name = ui.joinName || (store.account ? store.account.username : "");
        runAsync(async () => {
          const remote = await TableSync.getTable(ui.joinCode);
          if (!remote || !remote.slice || !remote.slice.table) throw new GameError("No table uses that code.");
          store.installSlice(remote.slice);
          store.roomRev = remote.rev;
          store.join(ui.joinCode, name, ui.joinColor);
          await TableSync.settled();
          ui.inLobby = true;
        });
      })
    );
  }

  function mix(hex, amount) {
    const value = parseInt(hex.slice(1), 16);
    const channels = [(value >> 16) & 255, (value >> 8) & 255, value & 255];
    const paper = [246, 241, 231];
    const mixed = channels.map((channel, index) => Math.round(channel * amount + paper[index] * (1 - amount)));
    return "rgb(" + mixed.join(",") + ")";
  }

  function paintJoin() {
    const hint = root.querySelector("[data-join-hint]");
    if (hint) hint.textContent = joinHint();
    const grid = root.querySelector("[data-color-grid='join']");
    if (!grid) return;
    grid.replaceWith(colorGrid(ui.joinColor, store.takenColors(ui.joinCode), (name) => { ui.joinColor = name; render(); }, "join"));
  }

  function colorGrid(selected, taken, onPick, gridName) {
    return el("div", { class: "colors", "data-color-grid": gridName || "" }, Catalog.playerColors.map((color) => {
      const on = selected === color.name;
      return el("button", {
        class: "swatch",
        text: cap(color.name),
        disabled: taken.includes(color.name),
        style: on ? "background:" + color.hex + ";color:#fff" : "background:" + mix(color.hex, 0.25) + ";color:#1c1915",
        onclick: () => { onPick(color.name); render(); },
      });
    }));
  }

  function pressable(className, onclick, kids) {
    return el("div", {
      class: className,
      role: "button",
      tabindex: "0",
      onclick,
      onkeydown: (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onclick();
        }
      },
    }, kids);
  }

  function joinHint() {
    if (ui.joinCode.trim().length !== 4) return store.preview(ui.joinCode);
    if (ui.looking) return "Looking for that table.";
    if (ui.joinMiss) return "No table uses that code.";
    return store.preview(ui.joinCode);
  }

  function lobby() {
    return el("div", { class: "shell" },
      el("div", { class: "content", "data-scroll": "lobby" }, el("div", { class: "pad-lg" },
        el("p", { class: "kicker", text: "LOBBY" }),
        el("h1", { class: "h-large", text: store.table ? store.table.code : "" }),
        el("p", { class: "muted", text: "Share this code. It stays with this game while anyone is still here. After everybody leaves, the code and its contracts stay for 24 hours, then the code can start a new game." }),
        el("div", { class: "card" },
          el("h2", { class: "h3", text: "Sitting down" }),
          store.seated.length
            ? store.seated.map((seat) => el("div", { class: "row" }, dot(seat.color), el("span", { class: "name", text: seat.displayName })))
            : el("p", { class: "muted", text: "Nobody is sitting down yet." })
        ),
        green("Enter the table", () => { ui.inLobby = false; render(); }),
        ghost("Leave game", () => { ui.confirmLeave = true; render(); })
      ))
    );
  }

  function shell() {
    const body = ui.tab === "chat"
      ? chatView()
      : el("div", { class: "content", "data-scroll": "main-" + ui.tab }, tabBody());
    return el("div", { class: "shell" }, topBar(), body, tabBar());
  }

  function topBar() {
    return el("div", { class: "top" },
      el("div", { class: "between" },
        el("div", {},
          el("p", { class: "kicker small", text: "MONOPOLY CONTRACT" }),
          el("div", { class: "h2", text: store.table ? store.table.code : "" })
        ),
        el("div", { class: "row top-links" },
          el("button", { class: "link", text: "Quick note", onclick: () => { ui.showNotes = true; render(); } }),
          el("button", { class: "link", text: "Lobby", onclick: () => { ui.inLobby = true; render(); } }),
          el("button", { class: "link", text: "This phone", onclick: () => { ui.showPhone = true; render(); } }),
          el("button", { class: "link danger", text: "Leave game", onclick: () => { ui.confirmLeave = true; render(); } })
        )
      ),
      el("div", { class: "scroller" }, el("div", { class: "people" }, store.seated.map((seat) => {
        const self = seat.id === store.me.id;
        return el("button", {
          class: "row person-link",
          disabled: self,
          onclick: () => { if (!self) openPrivateChat(seat.id); },
        }, dot(seat.color), el("span", { class: "name", text: seat.displayName }));
      })))
    );
  }

  function tabBar() {
    return el("nav", { class: "tabs" }, tabs.map(([id, label]) => el("button", {
      class: ui.tab === id ? "on" : "",
      onclick: () => selectTab(id),
    }, el("span", { text: label }), badge(id) ? el("span", { class: "bang", text: "!" }) : null)));
  }

  function badge(id) {
    if (id === "receiving") return store.incomingAlert;
    if (id === "chat") return store.chatAlert;
    return false;
  }

  function selectTab(id) {
    if (ui.tab === id) return;
    ui.tab = id;
    ui.tabState = freshTabState();
    ui.lastChatCount = -1;
    if (id === "receiving") store.markReceivingSeen();
    if (id === "chat") store.markChat(true, null);
    render();
  }

  function tabBody() {
    if (ui.tab === "market") return market();
    if (ui.tab === "contracts") return contracts();
    if (ui.tab === "mine") return mine();
    if (ui.tab === "receiving") return receiving();
    if (ui.tab === "agreement") return agreement();
    return null;
  }

  function market() {
    const listings = store.visibleListings();
    return el("div", { class: "pad" },
      el("h1", { class: "h-large", text: "Monopoly Contract" }),
      green("Put on the Table", openPut),
      listings.length ? null : el("p", { class: "empty", text: "Nothing on the table yet." }),
      listings.map((listing) => pressable("card", () => openDetail(listing.id), listingCard(listing)))
    );
  }

  function listingCard(listing) {
    const alert = store.sellerAlert(listing);
    const head = listing.propertyIds.length
      ? listing.propertyIds.map((id) => {
          const property = Catalog.property(id);
          if (!property) return null;
          return el("div", { class: "row" }, bar(property.colorHex), el("span", { class: "headline", text: property.name }), alert ? bang() : null);
        })
      : el("div", { class: "row" }, el("span", { class: "headline", text: store.listingTitle(listing) }), alert ? bang() : null);
    return [
      head,
      el("div", { class: "row" }, dot(listing.sellerColor), el("span", { text: listing.sellerName })),
      el("p", { class: "muted pre", text: summary(listing) }),
      listingNotes(listing),
    ];
  }

  function listingNotes(listing) {
    const attached = store.notesOnListing(listing.id);
    return el("div", { class: "note-stack", onclick: (event) => event.stopPropagation() },
      attached.map((note) => el("p", { class: "note-beside", text: note.body })),
      el("div", { class: "label", text: "Quick notes" }),
      quickNotePicks((note) => useSavedNote(note, { listingId: listing.id }))
    );
  }

  function summary(listing) {
    const bits = [];
    if (listing.askingPrice != null) bits.push(Catalog.money(listing.askingPrice));
    const math = Catalog.loanMath(listing.loanAmount ?? listing.askingPrice, listing.interest);
    if (math) bits.push(math);
    if (listing.wanted) bits.push(listing.wanted);
    if (listing.details) bits.push(listing.details);
    return bits.join(" · ");
  }

  function openPut() {
    Object.assign(ui.tabState, { showPut: true, kind: "property", putPicked: [], price: "", amount: "", interest: "", details: "", wanted: "" });
    render();
  }

  function openDetail(id) {
    ui.tabState.detailId = id;
    ui.tabState.editing = false;
    ui.tabState.countering = false;
    render();
  }

  function contracts() {
    const state = ui.tabState;
    const others = store.seated.filter((seat) => seat.id !== store.me.id);
    return el("div", { class: "pad" },
      el("h1", { class: "h-large", text: "Contracts" }),
      el("p", { class: "muted", text: "Tap every property in the deal. Tap one again to take it off. Then tap a player. Tap that player again to take them off." }),
      Catalog.properties.map((property) => {
        const on = state.picked.includes(property.id);
        return el("button", {
          class: "pick" + (on ? " on" : ""),
          onclick: () => { toggle(state.picked, property.id); render(); },
        }, bar(property.colorHex), el("span", { class: "grow headline", text: property.name }), on ? el("span", { text: "✓" }) : null);
      }),
      el("h2", { class: "h3", text: "Players" }),
      others.length ? null : el("p", { class: "muted", text: "Waiting for another player." }),
      others.map((seat) => {
        const on = state.playerId === seat.id;
        return el("button", {
          class: "person" + (on ? " on" : ""),
          onclick: () => { state.playerId = state.playerId === seat.id ? "" : seat.id; render(); },
        }, dot(seat.color), el("span", { class: "headline", text: seat.displayName }));
      }),
      state.picked.length && state.playerId ? green("Write the contract", () => openNote({
        propertyIds: state.picked.slice(),
        recipientId: state.playerId,
        draft: "",
        priorId: null,
        queuedAllowed: true,
        existingId: null,
      })) : null
    );
  }

  function mine() {
    const mineRows = store.visibleContracts().filter((contract) => contract.obligorId === store.me.id && !contract.accepted);
    const queued = mineRows.filter((contract) => contract.queued);
    const sent = mineRows.filter((contract) => !contract.queued);
    return el("div", { class: "pad" },
      el("h1", { class: "h-large", text: "My Contract" }),
      el("p", { class: "muted", text: "Queued drafts and sent contracts stay here until the other player accepts." }),
      mineRows.length ? null : el("p", { class: "empty", text: "Nothing saved yet." }),
      queued.map((contract) => pressable("card contract-row", (event) => {
        if (event.target.closest("button, input, textarea")) return;
        openNote({
          propertyIds: contract.propertyIds.slice(),
          recipientId: contract.recipientId || "",
          draft: contract.body,
          priorId: null,
          queuedAllowed: false,
          existingId: contract.id,
        });
      }, contractCard(contract, false, true))),
      sent.map((contract) => el("div", { class: "card contract-row" }, contractCard(contract, true, true)))
    );
  }

  function deleteContract(contract) {
    if (contract.accepted) {
      ui.tabState.endingId = contract.id;
      render();
      return;
    }
    if (contract.obligorId === store.me.id) {
      ui.tabState.unsendId = contract.id;
      render();
      return;
    }
    run(() => store.denyContract(contract.id));
    store.banner = "Offer denied.";
    render();
  }

  function draftKey(contract, note) {
    return contract.id + ":" + note.id;
  }

  function noteValue(contract, note) {
    const drafts = ui.tabState.noteDrafts;
    const key = draftKey(contract, note);
    const focused = document.activeElement && document.activeElement.id === "contract-note-" + key;
    if (!focused && !drafts[key + ":dirty"]) drafts[key] = note.body || "";
    if (drafts[key] == null) drafts[key] = note.body || "";
    return drafts[key];
  }

  function saveContractNote(contract, note) {
    const key = draftKey(contract, note);
    const typed = ui.tabState.noteDrafts[key];
    const text = String(typed != null ? typed : (note.body || ""));
    run(() => store.updateContractNote(contract.id, note.id, text));
    if (!store.banner) store.banner = "Quick note saved.";
    ui.tabState.noteDrafts[key + ":dirty"] = false;
    render();
  }

  function removeNote(contract, note) {
    if (note.id === "body") {
      deleteContract(contract);
      return;
    }
    run(() => store.removeContractNote(contract.id, note.id));
    render();
  }

  function contractColumns(contract, picks) {
    const notes = store.notesOnContract(contract.id);
    return el("div", { class: "note-stack", onclick: (event) => event.stopPropagation() },
      notes.length
        ? notes.map((note) => el("p", { class: "note-beside", text: note.body }))
        : el("p", { class: "fine", text: "No quick note" }),
      picks ? el("div", { class: "label", text: "Quick notes" }) : null,
      picks ? quickNotePicks((note) => useSavedNote(note, { contractId: contract.id })) : null
    );
  }

  function savedQuickNotes() {
    const notes = store.tableNotes().slice();
    const seen = new Set(notes.map((item) => item.body));
    if (store.account && Array.isArray(store.account.notes)) {
      store.account.notes.forEach((item) => {
        if (item && item.body && !seen.has(item.body)) {
          seen.add(item.body);
          notes.push(item);
        }
      });
    }
    return notes;
  }

  function quickNotePicks(onUse, editable) {
    const notes = savedQuickNotes();
    const tableIds = new Set(store.tableNotes().map((item) => item.id));
    if (!notes.length) return el("p", { class: "fine", text: "No saved quick note yet." });
    return el("div", { class: "quick-picks" }, notes.map((note) => el("div", { class: "note-line" },
      el("button", {
        class: "quick-pick",
        text: note.body,
        onclick: (event) => {
          event.stopPropagation();
          onUse(note);
        },
      }),
      editable && !tableIds.has(note.id) ? el("button", {
        class: "tiny",
        text: "Edit",
        onclick: (event) => {
          event.stopPropagation();
          ui.tabState.editingNoteId = note.id;
          ui.tabState.editText = note.body;
          render();
        },
      }) : null,
      editable && !tableIds.has(note.id) ? el("button", {
        class: "tiny danger",
        text: "Delete",
        onclick: (event) => {
          event.stopPropagation();
          ui.tabState.deletingNoteId = note.id;
          render();
        },
      }) : null
    )));
  }

  function applyNoteText(body) {
    const field = document.getElementById("note-body");
    const current = field ? field.value : String((ui.tabState && ui.tabState.note) || "");
    const trimmed = current.trim();
    const addition = trimmed ? "\n" + body : body;
    const next = trimmed ? trimmed + "\n" + body : body;
    if (ui.tabState) ui.tabState.note = next;
    if (!field) return;
    if (document.activeElement === field && typeof field.setRangeText === "function") {
      const end = field.value.length;
      field.setRangeText(addition, end, end, "end");
      ui.tabState.note = field.value;
      return;
    }
    field.value = next;
  }

  function useSavedNote(note, target) {
    run(() => {
      let saved = store.tableNotes().find((item) => item.id === note.id);
      if (!saved) {
        store.saveTableNote(null, note.body, []);
        saved = store.tableNotes().find((item) => item.body === note.body);
      }
      if (!saved) return;
      if (target.contractId) store.attachTableNote(saved.id, target.contractId);
      if (target.listingId) store.attachListingNote(saved.id, target.listingId);
    });
    renderSoon();
  }

  function contractCard(contract, sent, picks) {
    const who = sent
      ? "Sent to " + (contract.recipientName || "the other player")
      : (contract.recipientName || "Player");
    return [el("div", { class: "contract-main" }, propertyLines(contract.propertyIds), el("p", { text: who }), historyNotes(contract)), contractColumns(contract, picks)];
  }

  function receiving() {
    const incoming = store.visibleContracts().filter((contract) => !contract.accepted && !contract.queued && contract.recipientId === store.me.id);
    return el("div", { class: "pad" },
      el("h1", { class: "h-large", text: "Receiving contract" }),
      el("p", { class: "muted", text: "Only offers sent to you show up here." }),
      incoming.length ? null : el("p", { class: "empty", text: "No offers yet." }),
      incoming.map((contract) => el("div", { class: "card contract-row" },
        el("div", { class: "contract-main" },
          propertyLines(contract.propertyIds),
          el("p", { text: "From " + contract.obligorName }),
          historyNotes(contract),
          el("div", { class: "btn-row" },
            green("Accept", () => {
              run(() => store.acceptContract(contract.id));
              store.banner = "Offer accepted.";
              render();
            }),
            ghost("Decline", () => {
              run(() => store.denyContract(contract.id));
              store.banner = "Offer denied.";
              render();
            }),
            ghost("Counter", () => openNote({
              propertyIds: contract.propertyIds.slice(),
              recipientId: contract.obligorId,
              draft: "",
              priorId: contract.id,
              queuedAllowed: false,
              existingId: null,
            }))
          )
        ),
        contractColumns(contract, true)
      ))
    );
  }

  function agreement() {
    const accepted = store.visibleContracts().filter((contract) => contract.accepted && (contract.obligorId === store.me.id || contract.recipientId === store.me.id));
    return el("div", { class: "pad" },
      el("h1", { class: "h-large", text: "Contract agreement" }),
      accepted.length ? null : el("p", { class: "empty", text: "No agreements yet." }),
      accepted.map((contract) => el("div", { class: "card contract-row" },
        el("div", { class: "contract-main" },
          propertyLines(contract.propertyIds),
          el("p", { text: contract.obligorName + " and " + (contract.recipientName || "the other player") }),
          historyNotes(contract),
          store.otherDelete(contract) && !store.myDelete(contract) ? el("p", { text: "The other player wants to delete this contract." }) : null,
          store.myDelete(contract) ? el("p", { text: "Waiting for the other player to delete." }) : null,
          ghost("Delete", () => { ui.tabState.deleteId = contract.id; render(); })
        ),
        contractColumns(contract)
      ))
    );
  }

  function historyNotes(contract) {
    const thread = store.contractThread(contract);
    if (!thread.length) return null;
    return el("div", { class: "thread" }, thread.map((item) => el("div", { class: "thread-note" },
      item.name ? el("p", { class: "fine", text: item.name }) : null,
      el("p", { class: "pre", text: item.body })
    )));
  }

  function chatView() {
    const state = ui.tabState;
    const group = !state.privateWith;
    const other = store.db.seats.find((seat) => seat.id === state.privateWith);
    const messages = store.messages(group ? null : state.privateWith);
    return el("div", { class: "chat" },
      el("div", { class: "chat-head" },
        el("h1", { class: "h2", text: group ? "Public" : "Private with " + (other ? other.displayName : "player") })
      ),
      el("p", { class: "fine chat-room", text: group ? "Everyone at the table sees the public room." : "Only you and " + (other ? other.displayName : "that player") + " see this private chat." }),
      el("div", { class: "scroller" }, el("div", { class: "chips" }, [
        el("button", {
          class: "chip" + (group ? " on" : ""),
          text: "Public",
          onclick: () => {
            state.privateWith = "";
            ui.lastChatCount = -1;
            store.markChat(true, null);
            render();
          },
        }),
      ].concat(store.seated.filter((seat) => seat.id !== store.me.id).map((seat) => el("button", {
        class: "chip" + (state.privateWith === seat.id ? " on" : ""),
        text: "Private · " + seat.displayName,
        onclick: () => {
          state.privateWith = seat.id;
          ui.lastChatCount = -1;
          store.markChat(false, seat.id);
          render();
        },
      }))))),
      el("div", { class: "content", "data-scroll": "chat" }, el("div", { class: "pad" }, messages.map((message) => {
        if (message.kind === "system") return el("p", { class: "system", text: message.body });
        const mine = message.senderId === store.me.id;
        return el("div", { class: "bubble " + (mine ? "mine" : "theirs") },
          el("div", { class: "who", text: message.senderName }),
          el("div", { class: "pre", text: message.body })
        );
      }))),
      el("div", { class: "composer" },
        textInput("chat-draft", state.draft, (value) => { state.draft = value; }, { placeholder: group ? "Public message" : "Private message" }),
        green("Send", () => {
          run(() => {
            store.sendChat(state.draft, group ? null : state.privateWith);
            state.draft = "";
            store.markChat(group, group ? null : state.privateWith);
          });
          render();
        }, "chat-send")
      )
    );
  }

  function openPrivateChat(seatId) {
    if (ui.tab !== "chat") {
      ui.tab = "chat";
      ui.tabState = freshTabState();
    }
    ui.tabState.privateWith = seatId;
    ui.lastChatCount = -1;
    store.markChat(false, seatId);
    render();
  }

  function tabSheets() {
    const state = ui.tabState;
    const sheets = [];
    if (state.showPut) sheets.push(putSheet());
    if (state.detailId) sheets.push(detailSheet());
    if (state.editing) sheets.push(editSheet());
    if (state.countering) sheets.push(counterSheet());
    if (state.showNote && state.noteContext) sheets.push(noteSheet());
    return sheets;
  }

  function sheet(title, scrollKey, onClose, body, higher) {
    return el("section", { class: "sheet" + (higher ? " higher" : ""), role: "dialog", "aria-modal": "true" },
      el("div", { class: "nav" },
        el("button", { class: "link", text: "Close", onclick: onClose }),
        el("h1", { text: title }),
        el("span", { class: "link", "aria-hidden": "true" }, " ")
      ),
      el("div", { class: "sheet-body", "data-scroll": scrollKey }, store.banner ? el("p", { class: "sheet-error", text: store.banner }) : null, body)
    );
  }

  function putSheet() {
    const state = ui.tabState;
    const properties = store.listableProperties();
    const total = Catalog.loanMath(strictInt(state.amount), state.interest);
    return sheet("Put on the Table", "sheet-put", () => { state.showPut = false; render(); }, [
      el("p", { class: "muted", text: "Offer a property or a cash loan." }),
      el("div", { class: "kinds" },
        el("button", { class: state.kind === "property" ? "on" : "", text: "Property", onclick: () => { state.kind = "property"; render(); } }),
        el("button", { class: state.kind === "loan" ? "on" : "", text: "Cash loan", onclick: () => { state.kind = "loan"; render(); } })
      ),
      state.kind === "property" ? [
        properties.map((property) => {
          const on = state.putPicked.includes(property.id);
          return el("button", { class: "plain", onclick: () => { toggle(state.putPicked, property.id); render(); } },
            el("span", { class: "box" + (on ? " on" : ""), text: on ? "✓" : "" }),
            bar(property.colorHex),
            el("span", { text: property.name })
          );
        }),
        properties.length ? null : el("p", { class: "muted", text: "No property is free to list." }),
        labeled("Asking price", textInput("put-price", state.price, (value) => { state.price = value; }, { inputmode: "numeric", placeholder: "2500" })),
        labeled("Special conditions", areaInput("put-details", state.details, (value) => { state.details = value; }, { placeholder: "Special conditions" })),
      ] : [
        labeled("Amount", textInput("put-amount", state.amount, (value) => { state.amount = value; paintYield(); }, { inputmode: "numeric", placeholder: "1000" })),
        labeled("Interest rate", textInput("put-interest", state.interest, (value) => { state.interest = value; paintYield(); }, { inputmode: "decimal", placeholder: "100" })),
        el("p", { class: "fine yield", "data-loan-yield": "yes", "aria-readonly": "true", text: total || "The payback shows after the amount and interest." }),
      ],
      labeled("What you want in exchange", areaInput("put-wanted", state.wanted, (value) => { state.wanted = value; }, { placeholder: "Example: Park Place, or nothing if this is a loan" })),
      green("Publish listing", () => {
        run(() => {
          const math = Catalog.loanMath(strictInt(state.amount), state.interest);
          store.createListing(
            state.kind,
            state.putPicked.slice(),
            strictInt(state.price),
            strictInt(state.amount),
            state.kind === "loan" ? (state.interest === "" ? "" : state.interest + "%") : "",
            state.kind === "loan" ? math : state.details,
            state.wanted
          );
          state.showPut = false;
          store.banner = "It is on the table.";
        });
        render();
      }),
    ]);
  }

  function detailSheet() {
    const listing = store.db.listings.find((item) => item.id === ui.tabState.detailId);
    if (!listing) return sheet("On the table", "sheet-missing", () => { ui.tabState.detailId = null; render(); }, el("p", { text: "Listing not found" }));
    const openOffers = store.offers(listing.id);
    const deal = store.agreement(listing.id);
    const math = loanLine(listing);
    const mine = listing.sellerId === store.me.id;
    const canBuy = !mine && listing.status === "active" && !openOffers.some((offer) => offer.status === "pending" && offer.buyerId === store.me.id);
    return sheet("On the table", "sheet-detail-" + listing.id, () => { ui.tabState.detailId = null; render(); }, [
      el("div", { class: "row" }, el("h2", { class: "h2", text: store.listingTitle(listing) }), store.sellerAlert(listing) ? bang() : null),
      el("p", { text: statusText(listing) }),
      math ? el("p", { class: "h3", text: math }) : (listing.askingPrice != null ? el("p", { class: "h3", text: Catalog.money(listing.askingPrice) }) : null),
      listing.interest && (math == null || math === "") ? el("p", { text: "Interest: " + listing.interest }) : null,
      el("p", { text: "From: " + listing.sellerName }),
      listing.wanted ? el("p", { text: "Wants: " + listing.wanted }) : null,
      listing.details && listing.details !== math ? el("p", { class: "pre", text: listing.details }) : null,
      deal ? dealBox(deal) : null,
      openOffers.length ? el("h3", { class: "headline", text: "Offers" }) : null,
      openOffers.map((offer) => offerRow(listing, offer)),
      canBuy ? green(listing.offerKind === "property" ? "Accept" : "Accept terms", () => { run(() => store.acceptTerms(listing.id)); render(); }) : null,
      canBuy && listing.offerKind === "property" ? ghost("Counter", () => {
        ui.tabState.countering = true;
        ui.tabState.cash = "";
        ui.tabState.equity = "";
        ui.tabState.terms = "";
        ui.tabState.offerPicked = [];
        render();
      }) : null,
      canBuy ? ghost("Decline", () => {
        store.passListing(listing.id);
        ui.tabState.detailId = null;
        render();
      }, true) : null,
      mine && listing.status !== "sold" ? ghost("Take off the table", () => {
        run(() => { store.withdrawListing(listing.id); ui.tabState.detailId = null; });
        render();
      }) : null,
      mine && listing.status !== "sold" ? ghost("Edit listing", () => {
        ui.tabState.editing = true;
        ui.tabState.editPrice = listing.askingPrice != null ? String(listing.askingPrice) : "";
        ui.tabState.editDetails = listing.details;
        ui.tabState.editWanted = listing.wanted;
        render();
      }) : null,
    ]);
  }

  function loanLine(listing) {
    if (listing.offerKind !== "loan") return null;
    return Catalog.loanMath(listing.loanAmount ?? listing.askingPrice, listing.interest);
  }

  function statusText(listing) {
    if (listing.status === "pending_sale") return "Accepted, waiting for signatures";
    if (listing.status === "pending_approval") return "Waiting for the other owners";
    return "On the table";
  }

  function dealBox(deal) {
    const mine = deal.signatures.find((sig) => sig.playerId === store.me.id);
    return el("div", { class: "card" },
      el("h3", { class: "headline", text: "Deal sheet" }),
      el("p", { class: "pre", text: deal.conditions }),
      deal.signatures.map((sig) => el("p", { text: sig.playerName + " (" + sig.role + "): " + (sig.signedAt ? "Signed" : "Not signed") + (sig.paidAt ? ", paid" : "") })),
      mine && !mine.signedAt ? green("Sign", () => { run(() => store.sign(deal.id)); render(); }) : null,
      deal.status === "awaiting_payment" && mine && !mine.paidAt ? green("Confirm handoff", () => { run(() => store.confirmHandoff(deal.id)); render(); }) : null,
      deal.status !== "completed" ? ghost("Decline", () => { run(() => store.declineDeal(deal.id)); render(); }, true) : null
    );
  }

  function offerRow(listing, offer) {
    return el("div", { class: "card" },
      el("h3", { class: "headline", text: offer.fromName + " · " + offer.status }),
      el("p", { text: offerBits(offer) }),
      listing.sellerId === store.me.id && offer.status === "pending" ? green("Accept", () => { run(() => store.acceptOffer(offer.id)); render(); }) : null,
      offer.fromId === store.me.id && offer.status === "pending" ? ghost("Take off", () => { run(() => store.rejectOffer(offer.id)); render(); }) : null
    );
  }

  function offerBits(offer) {
    const bits = [];
    if (offer.cash > 0) bits.push(Catalog.money(offer.cash));
    offer.propertyIds.forEach((id) => { const property = Catalog.property(id); if (property) bits.push(property.name); });
    if (offer.equityPercent > 0) bits.push(offer.equityPercent + "% equity kept by seller");
    if (offer.customTerms) bits.push(offer.customTerms);
    return bits.length ? bits.join(", ") : "Custom deal";
  }

  function editSheet() {
    const state = ui.tabState;
    const listing = store.db.listings.find((item) => item.id === state.detailId);
    if (!listing) return el("div");
    return sheet("Edit listing", "sheet-edit", () => { state.editing = false; render(); }, [
      el("p", { class: "muted", text: "Changing this listing cancels an accepted deal and asks everyone to approve the new terms." }),
      labeled(listing.offerKind === "property" ? "Asking price" : "Amount", textInput("edit-price", state.editPrice, (value) => { state.editPrice = value; }, { inputmode: "numeric", placeholder: "Price" })),
      labeled("Special conditions", areaInput("edit-details", state.editDetails, (value) => { state.editDetails = value; }, { placeholder: "Special conditions" })),
      labeled("What you want", areaInput("edit-wanted", state.editWanted, (value) => { state.editWanted = value; }, { placeholder: "What you want" })),
      green("Save listing", () => {
        run(() => {
          store.updateListing(listing.id, strictInt(state.editPrice), state.editDetails, state.editWanted);
          state.editing = false;
        });
        render();
      }),
    ], true);
  }

  function counterSheet() {
    const state = ui.tabState;
    const listing = store.db.listings.find((item) => item.id === state.detailId);
    if (!listing) return el("div");
    const mine = Catalog.properties.filter((property) => {
      return store.db.ownership.some((item) => item.propertyId === property.id && item.ownerId === store.me.id && item.tableId === store.me.tableId)
        && !listing.propertyIds.includes(property.id);
    });
    return sheet("Counter", "sheet-counter", () => { state.countering = false; render(); }, [
      el("p", { class: "muted", text: "Cash, deeds, equity the seller keeps, or a custom mix. The seller must accept before anything moves." }),
      labeled("Cash", textInput("counter-cash", state.cash, (value) => { state.cash = value; }, { inputmode: "numeric", placeholder: "0" })),
      el("div", { class: "label", text: "Your properties" }),
      mine.length ? null : el("p", { class: "muted", text: "You have no other deeds to offer." }),
      mine.map((property) => {
        const on = state.offerPicked.includes(property.id);
        return el("button", { class: "plain", onclick: () => { toggle(state.offerPicked, property.id); render(); } },
          el("span", { class: "box" + (on ? " on" : ""), text: on ? "✓" : "" }),
          el("span", { text: property.name })
        );
      }),
      labeled("Percent of this property the seller keeps", textInput("counter-equity", state.equity, (value) => { state.equity = value; }, { inputmode: "numeric", placeholder: "0" })),
      labeled("Custom terms", areaInput("counter-terms", state.terms, (value) => { state.terms = value; }, { placeholder: "Terms" })),
      green("Submit offer", () => {
        run(() => {
          store.makeOffer(listing.id, strictInt(state.cash) ?? 0, state.offerPicked.slice(), strictInt(state.equity) ?? 0, state.terms);
          state.countering = false;
        });
        render();
      }),
    ], true);
  }

  function paintYield() {
    const node = root.querySelector("[data-loan-yield]");
    if (!node || !ui.tabState) return;
    const line = Catalog.loanMath(strictInt(ui.tabState.amount), ui.tabState.interest);
    node.textContent = line || "The payback shows after the amount and interest.";
  }

  function notesSheet() {
    const notes = store.tableNotes();
    const contracts = store.visibleContracts();
    return sheet("Quick note", "sheet-notes", () => { ui.showNotes = false; render(); }, [
      labeled("Quick note", textInput("quick-note-body", ui.noteDraft, (value) => { ui.noteDraft = value; }, { placeholder: "Quick note" })),
      el("div", { class: "label", text: "Attach to contracts" }),
      contracts.length ? null : el("p", { class: "fine", text: "Make a contract, then select it here. One note can sit on several." }),
      contracts.map((contract) => {
        const on = ui.noteContracts.includes(contract.id);
        return el("button", {
          class: "plain",
          onclick: (event) => {
            toggle(ui.noteContracts, contract.id);
            const box = event.currentTarget.querySelector(".box");
            const picked = ui.noteContracts.includes(contract.id);
            if (box) {
              box.className = "box" + (picked ? " on" : "");
              box.textContent = picked ? "✓" : "";
            }
          },
        },
          el("span", { class: "box" + (on ? " on" : ""), text: on ? "✓" : "" }),
          el("span", { text: contract.title || "Contract" })
        );
      }),
      green(ui.noteEditId ? "Save" : "Add note", () => {
        run(() => store.saveTableNote(ui.noteEditId, ui.noteDraft, ui.noteContracts.slice()));
        if (!store.banner) {
          ui.noteEditId = null;
          ui.noteDraft = "";
          ui.noteContracts = [];
        }
        render();
      }),
      notes.map((note) => el("div", { class: "note-line" },
        el("p", { class: "note-copy", text: note.body }),
        el("button", {
          class: "tiny",
          text: "Edit",
          onclick: () => {
            ui.noteEditId = note.id;
            ui.noteDraft = note.body;
            ui.noteContracts = (note.contractIds || []).slice();
            render();
          },
        }),
        el("button", {
          class: "tiny danger",
          text: "Delete",
          onclick: () => {
            run(() => store.deleteTableNote(note.id));
            if (ui.noteEditId === note.id) {
              ui.noteEditId = null;
              ui.noteDraft = "";
              ui.noteContracts = [];
            }
            render();
          },
        })
      ))
    ]);
  }

  function openNote(context) {
    ui.tabState.showNote = true;
    ui.tabState.noteContext = context;
    ui.tabState.note = context.draft || "";
    ui.tabState.editingNoteId = null;
    ui.tabState.editText = "";
    ui.tabState.deletingNoteId = null;
    render();
  }

  function noteSheet() {
    const state = ui.tabState;
    const context = state.noteContext;
    const recipient = store.db.seats.find((seat) => seat.id === context.recipientId);
    const prior = context.priorId ? store.db.contracts.find((item) => item.id === context.priorId) : null;
    const history = prior ? store.contractThread(prior) : [];
    return sheet(context.priorId ? "Counter" : "Contract", "sheet-note", () => { state.showNote = false; render(); }, [
      propertyLines(context.propertyIds).map((line) => line),
      recipient ? el("p", { class: "muted", text: recipient.displayName }) : null,
      history.length ? el("h2", { class: "headline", text: "History" }) : null,
      history.length ? el("div", { class: "thread" }, history.map((item) => el("div", { class: "thread-note" },
        item.name ? el("p", { class: "fine", text: item.name }) : null,
        el("p", { class: "pre", text: item.body })
      ))) : null,
      context.priorId ? el("h2", { class: "headline", text: "Your counter" }) : null,
      areaInput("note-body", state.note, (value) => { state.note = value; }, { placeholder: context.priorId ? "Add your counter under the history" : "Contract note" }),
      el("h2", { class: "headline", text: "Quick notes" }),
      quickNotePicks((note) => applyNoteText(note.body), true),
      state.editingNoteId ? [
        textInput("note-edit", state.editText, (value) => { state.editText = value; }, { placeholder: "Quick note" }),
        green("Save", () => {
          run(() => store.updateNote(state.editingNoteId, state.editText));
          state.editingNoteId = null;
          render();
        }),
      ] : null,
      green("Sent contract", () => saveNote(false)),
      context.queuedAllowed ? ghost("Queue", () => saveNote(true)) : null,
    ], true);
  }

  function saveNote(queued) {
    const state = ui.tabState;
    const context = state.noteContext;
    run(() => {
      if (context.existingId && context.queuedAllowed === false && !context.priorId) store.unsendContract(context.existingId);
      store.sendContract(context.propertyIds, context.recipientId, state.note, queued, context.priorId);
      state.showNote = false;
      store.banner = queued ? "Saved in My Contract." : "Contract sent.";
    });
    render();
  }

  function phoneSheet() {
    return sheet("This phone", "sheet-phone", () => { ui.showPhone = false; render(); }, [
      el("p", { class: "section", text: "Who is holding this phone" }),
      store.seated.map((seat) => el("button", {
        class: "plain",
        onclick: () => { store.useSeat(seat.id); ui.showPhone = false; render(); },
      }, dot(seat.color), el("span", { text: seat.displayName }), seat.id === store.me.id ? el("span", { class: "muted", text: "Now" }) : null)),
      green("Add a player on this phone", () => {
        ui.showPhone = false;
        ui.showAdd = true;
        ui.addName = "";
        ui.addColor = "blue";
        render();
      }),
    ], true);
  }

  function addSheet() {
    const taken = store.seated.map((seat) => seat.color);
    return sheet("Add player", "sheet-add", () => { ui.showAdd = false; render(); }, [
      el("p", { class: "muted", text: "They stay at the table. Use This phone to hand it over." }),
      textInput("add-name", ui.addName, (value) => { ui.addName = value; }, { placeholder: "Name", "aria-label": "Name" }),
      colorGrid(ui.addColor, taken, (name) => { ui.addColor = name; }),
      green("Add player", () => {
        run(() => {
          store.addPlayer(ui.addName, ui.addColor);
          ui.showAdd = false;
        });
        render();
      }),
    ], true);
  }

  function showEnd() {
    const contract = store.incomingExterminate();
    return !!contract && ui.askedEnd !== contract.id + ":" + contract.endRequestedAt;
  }

  function dismissEnd() {
    const contract = store.incomingExterminate();
    if (contract) ui.askedEnd = contract.id + ":" + contract.endRequestedAt;
  }

  function endSheet() {
    const contract = store.incomingExterminate();
    return el("div", { class: "half end", onclick: (event) => { if (event.target === event.currentTarget) { dismissEnd(); render(); } } },
      el("div", { class: "half-card", role: "dialog" },
        el("h2", { class: "h3", text: "Are you sure you want to exterminate this contract?" }),
        el("p", { class: "pre", text: contract ? contract.body : "" }),
        el("div", { class: "btn-row" },
          ghost("Keep", () => { dismissEnd(); render(); }),
          green("Exterminate", () => {
            if (contract) {
              try {
                const result = store.exterminate(contract.id);
                if (result === "removed") store.banner = "Contract exterminated.";
                else if (result === "expired") store.banner = "That request ran out.";
                else store.banner = "Waiting for the other player.";
              } catch (error) { /* the iOS confirm sheet keeps this error */ }
            }
            dismissEnd();
            render();
          })
        )
      )
    );
  }

  function showStay() {
    const contract = store.stayContract();
    return !!contract && ui.askedStay !== contract.id;
  }

  function dismissStay() {
    const contract = store.stayContract();
    if (!contract) return;
    ui.askedStay = contract.id;
    store.clearStay(contract.id);
  }

  function staySheet() {
    const contract = store.stayContract();
    return el("div", { class: "half", onclick: (event) => { if (event.target === event.currentTarget) { dismissStay(); render(); } } },
      el("div", { class: "half-card", role: "dialog" },
        el("h2", { class: "h2", text: "The contract stays." }),
        el("p", { class: "pre", text: contract ? contract.body : "" }),
        green("Close", () => { dismissStay(); render(); })
      )
    );
  }

  function activeDialog() {
    if (ui.confirmLeave) {
      return dialog("Are you sure you want to leave?", "", [
        ["Leave game", true, () => { ui.confirmLeave = false; store.leave(); render(); }],
        ["Stay", false, () => { ui.confirmLeave = false; render(); }],
      ], () => { ui.confirmLeave = false; render(); });
    }
    if (ui.tabState.deletingNoteId) {
      const id = ui.tabState.deletingNoteId;
      return dialog("Are you sure you want to delete this quick note?", "", [
        ["Delete", true, () => { run(() => store.deleteNote(id)); ui.tabState.deletingNoteId = null; render(); }],
        ["Keep", false, () => { ui.tabState.deletingNoteId = null; render(); }],
      ], () => { ui.tabState.deletingNoteId = null; render(); });
    }
    if (ui.tabState.unsendId) {
      const id = ui.tabState.unsendId;
      return dialog("Are you sure you want to unsend this contract?", "", [
        ["Unsend", true, () => {
          run(() => store.unsendContract(id));
          store.banner = "Contract unsent.";
          ui.tabState.unsendId = null;
          render();
        }],
        ["Keep", false, () => { ui.tabState.unsendId = null; render(); }],
      ], () => { ui.tabState.unsendId = null; render(); });
    }
    if (ui.tabState.deleteId) {
      const contract = store.db.contracts.find((item) => item.id === ui.tabState.deleteId);
      return dialog("Delete this contract? It stays until the other player deletes it too.", contract ? contract.body : "", [
        ["Delete", true, () => {
          if (contract) {
            try {
              const result = store.deleteAgreement(contract.id);
              store.banner = result === "removed" ? "Contract deleted." : "Waiting for the other player to delete.";
            } catch (error) {
              store.banner = error.message;
            }
          }
          ui.tabState.deleteId = null;
          render();
        }],
        ["Keep", false, () => { ui.tabState.deleteId = null; render(); }],
      ], () => { ui.tabState.deleteId = null; render(); });
    }
    if (ui.tabState.endingId) {
      const contract = store.db.contracts.find((item) => item.id === ui.tabState.endingId);
      return dialog("Are you sure you want to exterminate this contract?", contract ? contract.body : "", [
        ["Exterminate", true, () => {
          if (contract) {
            try {
              const result = store.exterminate(contract.id);
              if (result === "removed") store.banner = "Contract exterminated.";
              else if (result === "expired") store.banner = "That request ran out.";
              else store.banner = "Waiting for the other player.";
            } catch (error) {
              store.banner = error.message;
            }
          }
          ui.tabState.endingId = null;
          render();
        }],
        ["Keep", false, () => { ui.tabState.endingId = null; render(); }],
      ], () => { ui.tabState.endingId = null; render(); });
    }
    return null;
  }

  function dialog(title, message, actions, onBackdrop) {
    return el("div", { class: "backdrop", onclick: (event) => { if (event.target === event.currentTarget) onBackdrop(); } },
      el("div", { class: "dialog", role: "dialog", "aria-modal": "true" },
        el("div", { class: "dialog-copy" },
          el("p", { class: "dialog-title", text: title }),
          message ? el("p", { class: "pre", text: message }) : null
        ),
        actions.map(([label, danger, onclick]) => el("button", { class: danger ? "danger" : "", text: label, onclick }))
      )
    );
  }

  ui.tabState = freshTabState();
  resetGateFields();
  loadLogin();
  render();
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
})();
