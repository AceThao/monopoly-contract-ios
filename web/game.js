/* Rules and catalog from MonopolyContract/MonopolyContractApp.swift.
   Cash is stored and never shown or moved. Deeds move only after both
   sides sign and confirm the handoff. */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.MonopolyContract = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  class GameError extends Error {
    constructor(message) {
      super(message);
      this.name = "GameError";
    }
  }

  const Catalog = {
    maxPlayers: 10,
    startingCash: 1500,
    playerColors: [
      { name: "red", hex: "#c62828" },
      { name: "blue", hex: "#1565c0" },
      { name: "green", hex: "#2e7d32" },
      { name: "yellow", hex: "#f9a825" },
      { name: "orange", hex: "#ef6c00" },
      { name: "purple", hex: "#6a1b9a" },
      { name: "black", hex: "#212121" },
      { name: "brown", hex: "#6d4c41" },
      { name: "pink", hex: "#e56aa8" },
      { name: "teal", hex: "#128a8a" },
    ],
    properties: [
      { id: "mediterranean", name: "Mediterranean Avenue", colorGroup: "brown", colorHex: "#8B5A2B", kind: "street", basePrice: 60 },
      { id: "baltic", name: "Baltic Avenue", colorGroup: "brown", colorHex: "#8B5A2B", kind: "street", basePrice: 60 },
      { id: "oriental", name: "Oriental Avenue", colorGroup: "light_blue", colorHex: "#A6D8F0", kind: "street", basePrice: 100 },
      { id: "vermont", name: "Vermont Avenue", colorGroup: "light_blue", colorHex: "#A6D8F0", kind: "street", basePrice: 100 },
      { id: "connecticut", name: "Connecticut Avenue", colorGroup: "light_blue", colorHex: "#A6D8F0", kind: "street", basePrice: 120 },
      { id: "st_charles", name: "St. Charles Place", colorGroup: "pink", colorHex: "#E07AB0", kind: "street", basePrice: 140 },
      { id: "states", name: "States Avenue", colorGroup: "pink", colorHex: "#E07AB0", kind: "street", basePrice: 140 },
      { id: "virginia", name: "Virginia Avenue", colorGroup: "pink", colorHex: "#E07AB0", kind: "street", basePrice: 160 },
      { id: "st_james", name: "St. James Place", colorGroup: "orange", colorHex: "#F7941D", kind: "street", basePrice: 180 },
      { id: "tennessee", name: "Tennessee Avenue", colorGroup: "orange", colorHex: "#F7941D", kind: "street", basePrice: 180 },
      { id: "new_york", name: "New York Avenue", colorGroup: "orange", colorHex: "#F7941D", kind: "street", basePrice: 200 },
      { id: "kentucky", name: "Kentucky Avenue", colorGroup: "red", colorHex: "#ED1C24", kind: "street", basePrice: 220 },
      { id: "indiana", name: "Indiana Avenue", colorGroup: "red", colorHex: "#ED1C24", kind: "street", basePrice: 220 },
      { id: "illinois", name: "Illinois Avenue", colorGroup: "red", colorHex: "#ED1C24", kind: "street", basePrice: 240 },
      { id: "atlantic", name: "Atlantic Avenue", colorGroup: "yellow", colorHex: "#E6C200", kind: "street", basePrice: 260 },
      { id: "ventnor", name: "Ventnor Avenue", colorGroup: "yellow", colorHex: "#E6C200", kind: "street", basePrice: 260 },
      { id: "marvin_gardens", name: "Marvin Gardens", colorGroup: "yellow", colorHex: "#E6C200", kind: "street", basePrice: 280 },
      { id: "pacific", name: "Pacific Avenue", colorGroup: "green", colorHex: "#1B8A3A", kind: "street", basePrice: 300 },
      { id: "north_carolina", name: "North Carolina Avenue", colorGroup: "green", colorHex: "#1B8A3A", kind: "street", basePrice: 300 },
      { id: "pennsylvania_ave", name: "Pennsylvania Avenue", colorGroup: "green", colorHex: "#1B8A3A", kind: "street", basePrice: 320 },
      { id: "park_place", name: "Park Place", colorGroup: "dark_blue", colorHex: "#1A3E8A", kind: "street", basePrice: 350 },
      { id: "boardwalk", name: "Boardwalk", colorGroup: "dark_blue", colorHex: "#1A3E8A", kind: "street", basePrice: 400 },
      { id: "reading_railroad", name: "Reading Railroad", colorGroup: "railroad", colorHex: "#4A4A4A", kind: "railroad", basePrice: 200 },
      { id: "penn_railroad", name: "Pennsylvania Railroad", colorGroup: "railroad", colorHex: "#4A4A4A", kind: "railroad", basePrice: 200 },
      { id: "bo_railroad", name: "B&O Railroad", colorGroup: "railroad", colorHex: "#4A4A4A", kind: "railroad", basePrice: 200 },
      { id: "short_line", name: "Short Line", colorGroup: "railroad", colorHex: "#4A4A4A", kind: "railroad", basePrice: 200 },
      { id: "electric", name: "Electric Company", colorGroup: "utility", colorHex: "#C4A035", kind: "utility", basePrice: 150 },
      { id: "water", name: "Water Works", colorGroup: "utility", colorHex: "#C4A035", kind: "utility", basePrice: 150 },
    ],
  };

  Catalog.property = function (id) {
    return Catalog.properties.find((item) => item.id === id) || null;
  };

  Catalog.playerHex = function (name) {
    const found = Catalog.playerColors.find((item) => item.name === name);
    return found ? found.hex : "#212121";
  };

  Catalog.money = function (amount) {
    if (typeof amount !== "number" || !Number.isFinite(amount)) return "$0";
    const nearest = Math.round(amount);
    if (Math.abs(amount - nearest) < 1e-9) {
      return "$" + nearest.toLocaleString("en-US");
    }
    const sign = amount < 0 ? "-" : "";
    return sign + "$" + Math.abs(amount).toFixed(2);
  };

  Catalog.loanMath = function (amount, interest) {
    if (amount == null || amount <= 0) return "";
    const cleaned = String(interest == null ? "" : interest).replaceAll("%", "").trim();
    const rate = strictDouble(cleaned);
    if (rate == null || cleaned === "") return "";
    const extra = Math.round((Number(amount) * rate / 100) * 100) / 100;
    const total = Number(amount) + extra;
    return Catalog.money(amount) + " + " + Catalog.money(extra) + " interest = " + Catalog.money(total) + " total";
  };

  function strictInt(text) {
    if (typeof text === "number" && Number.isSafeInteger(text)) return text === 0 ? 0 : text;
    if (typeof text !== "string" || !/^[+-]?\d+$/.test(text)) return null;
    const n = Number(text);
    if (!Number.isSafeInteger(n)) return null;
    return n === 0 ? 0 : n;
  }

  function strictDouble(text) {
    if (typeof text !== "string" || text.length === 0) return null;
    if (!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(text)) return null;
    const n = Number(text);
    return Number.isFinite(n) ? n : null;
  }

  function fold(value) {
    return String(value).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  }

  function nowIso() {
    return new Date().toISOString();
  }

  function uuid() {
    if (typeof crypto !== "undefined" && crypto.randomUUID) return crypto.randomUUID();
    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
      const r = (Math.random() * 16) | 0;
      return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
    });
  }

  function rotr(x, n) {
    return (x >>> n) | (x << (32 - n));
  }

  function sha256Hex(message) {
    const K = new Uint32Array([
      0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
      0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
      0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
      0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
      0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
      0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
      0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
      0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
    ]);
    const bytes = new TextEncoder().encode(message);
    const bitLen = bytes.length * 8;
    const withPad = new Uint8Array((((bytes.length + 9 + 63) >> 6) << 6));
    withPad.set(bytes);
    withPad[bytes.length] = 0x80;
    const view = new DataView(withPad.buffer);
    view.setUint32(withPad.length - 8, Math.floor(bitLen / 0x100000000));
    view.setUint32(withPad.length - 4, bitLen >>> 0);
    let h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a;
    let h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;
    const w = new Uint32Array(64);
    for (let i = 0; i < withPad.length; i += 64) {
      for (let t = 0; t < 16; t++) w[t] = view.getUint32(i + t * 4);
      for (let t = 16; t < 64; t++) {
        const s0 = rotr(w[t - 15], 7) ^ rotr(w[t - 15], 18) ^ (w[t - 15] >>> 3);
        const s1 = rotr(w[t - 2], 17) ^ rotr(w[t - 2], 19) ^ (w[t - 2] >>> 10);
        w[t] = (w[t - 16] + s0 + w[t - 7] + s1) >>> 0;
      }
      let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
      for (let t = 0; t < 64; t++) {
        const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
        const ch = ((e & f) ^ (~e & g)) >>> 0;
        const temp1 = (h + S1 + ch + K[t] + w[t]) >>> 0;
        const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
        const maj = ((a & b) ^ (a & c) ^ (b & c)) >>> 0;
        const temp2 = (S0 + maj) >>> 0;
        h = g;
        g = f;
        f = e;
        e = (d + temp1) >>> 0;
        d = c;
        c = b;
        b = a;
        a = (temp1 + temp2) >>> 0;
      }
      h0 = (h0 + a) >>> 0;
      h1 = (h1 + b) >>> 0;
      h2 = (h2 + c) >>> 0;
      h3 = (h3 + d) >>> 0;
      h4 = (h4 + e) >>> 0;
      h5 = (h5 + f) >>> 0;
      h6 = (h6 + g) >>> 0;
      h7 = (h7 + h) >>> 0;
    }
    return [h0, h1, h2, h3, h4, h5, h6, h7].map((v) => v.toString(16).padStart(8, "0")).join("");
  }

  function memoryStorage() {
    const map = new Map();
    return {
      getItem(key) { return map.has(key) ? map.get(key) : null; },
      setItem(key, value) { map.set(key, String(value)); },
      removeItem(key) { map.delete(key); },
    };
  }

  function blankDb() {
    return {
      accounts: [],
      tables: [],
      seats: [],
      ownership: [],
      shares: [],
      contracts: [],
      listings: [],
      offers: [],
      agreements: [],
      messages: [],
      passes: [],
      quickNotes: [],
      seen: { receiving: {}, chat: {} },
    };
  }

  const SEAT_KEY = "monopolyContractSeat";
  const ACCOUNT_KEY = "monopolyContractAccount";
  const DB_KEY = "monopolyContractTable";
  const NOTES_KEY = "monopolyContractNotes";

  class GameStore {
    constructor(storage) {
      this.storage = storage || defaultStorage();
      this.db = blankDb();
      this.accountToken = null;
      this.seatId = null;
      this.playing = false;
      this.banner = null;
      this.droppedNotes = new Set();
      this.load();
      this.accountToken = this.storage.getItem(ACCOUNT_KEY);
      this.seatId = this.storage.getItem(SEAT_KEY);
      if (!this.account) this.accountToken = null;
      if (!this.me) this.seatId = null;
    }

    get account() {
      return this.db.accounts.find((item) => item.token === this.accountToken) || null;
    }

    get me() {
      return this.db.seats.find((item) => item.id === this.seatId && !item.removed) || null;
    }

    get table() {
      return this.db.tables.find((item) => item.id === this.me?.tableId) || null;
    }

    get seated() {
      if (!this.table) return [];
      const others = this.db.seats.filter((item) => item.tableId === this.table.id && !item.removed && item.id !== this.me?.id);
      return this.me ? [this.me, ...others] : others;
    }

    register(username, password) {
      const name = this.cleanUsername(username);
      const secret = this.cleanPassword(password);
      if (this.db.accounts.some((item) => item.usernameKey === fold(name))) {
        throw new GameError("That username is already used.");
      }
      const account = {
        id: uuid(),
        username: name,
        usernameKey: fold(name),
        passwordHash: this.hash(secret),
        token: uuid(),
        notes: [],
      };
      this.db.accounts.push(account);
      this.accountToken = account.token;
      this.save();
    }

    login(username, password) {
      const key = fold(String(username).trim());
      const found = this.db.accounts.find((item) => item.usernameKey === key);
      if (!found || !this.verify(password, found.passwordHash)) {
        throw new GameError("That username or password is wrong.");
      }
      this.accountToken = found.token;
      this.adoptSharedNotes();
      this.save();
    }

    signOutAccount() {
      this.accountToken = null;
      this.storage.removeItem(ACCOUNT_KEY);
    }

    addNote(body) {
      const text = this.cleanNote(body);
      const index = this.accountIndex();
      if (!this.account || index < 0) throw new GameError("Sign in to keep a quick note.");
      const current = this.db.accounts[index];
      const existing = current.notes.findIndex((item) => item.body === text);
      if (existing >= 0) {
        current.notes[existing].updatedAt = nowIso();
      } else {
        current.notes.unshift({ id: uuid(), body: text, createdAt: nowIso(), updatedAt: nowIso() });
        if (current.notes.length > 24) current.notes = current.notes.slice(0, 24);
      }
      this.save();
    }

    updateNote(id, body) {
      const text = this.cleanNote(body);
      const index = this.accountIndex();
      if (!this.account || index < 0) throw new GameError("That quick note is not yours.");
      const note = this.db.accounts[index].notes.findIndex((item) => item.id === id);
      if (note < 0) throw new GameError("That quick note is not yours.");
      this.db.accounts[index].notes[note].body = text;
      this.db.accounts[index].notes[note].updatedAt = nowIso();
      this.save();
    }

    deleteNote(id) {
      const index = this.accountIndex();
      if (!this.account || index < 0) throw new GameError("That quick note is not yours.");
      const before = this.db.accounts[index].notes.length;
      this.droppedNotes.add(id);
      this.db.accounts[index].notes = this.db.accounts[index].notes.filter((item) => item.id !== id);
      if (this.db.accounts[index].notes.length === before) throw new GameError("That quick note is not yours.");
      this.save();
    }

    tableNotes() {
      if (!this.account || !Array.isArray(this.account.notes)) return [];
      return this.account.notes.filter((item) => item && item.body);
    }

    notesOnContract(contractId) {
      return this.tableNotes().filter((item) => Array.isArray(item.contractIds) && item.contractIds.includes(contractId));
    }

    saveTableNote(id, body, contractIds) {
      if (!this.account) throw new GameError("Sign in to keep a quick note.");
      const text = this.cleanNote(body);
      if (!Array.isArray(this.account.notes)) this.account.notes = [];
      const allowed = new Set(this.visibleContracts().map((item) => item.id));
      const ids = [];
      (contractIds || []).forEach((item) => {
        if (allowed.has(item) && !ids.includes(item)) ids.push(item);
      });
      if (id) {
        const note = this.account.notes.find((item) => item.id === id);
        if (!note) throw new GameError("That quick note is not yours.");
        note.body = text;
        note.contractIds = ids;
        note.accountId = this.account.id;
        note.updatedAt = nowIso();
      } else {
        this.account.notes.unshift({
          id: uuid(),
          accountId: this.account.id,
          body: text,
          contractIds: ids,
          listingIds: [],
          createdAt: nowIso(),
          updatedAt: nowIso(),
        });
      }
      this.save();
    }

    attachTableNote(id, contractId) {
      const note = this.noteOnThisTable(id);
      if (!this.visibleContracts().some((item) => item.id === contractId)) throw new GameError("That contract is not on this table.");
      if (!Array.isArray(note.contractIds)) note.contractIds = [];
      if (!note.contractIds.includes(contractId)) note.contractIds.push(contractId);
      note.updatedAt = nowIso();
      this.save();
    }

    attachListingNote(id, listingId) {
      const note = this.noteOnThisTable(id);
      const listing = this.db.listings.find((item) => item.id === listingId && item.tableId === this.me.tableId);
      if (!listing) throw new GameError("That listing is not on this table.");
      if (!Array.isArray(note.listingIds)) note.listingIds = [];
      if (!note.listingIds.includes(listingId)) note.listingIds.push(listingId);
      note.updatedAt = nowIso();
      this.save();
    }

    notesOnListing(listingId) {
      return this.tableNotes().filter((item) => Array.isArray(item.listingIds) && item.listingIds.includes(listingId));
    }

    noteOnThisTable(id) {
      if (!this.account) throw new GameError("Sign in to keep a quick note.");
      const note = this.tableNotes().find((item) => item.id === id);
      if (!note) throw new GameError("That quick note is not yours.");
      return note;
    }

    deleteTableNote(id) {
      if (!this.account) throw new GameError("That quick note is not yours.");
      if (!Array.isArray(this.account.notes)) this.account.notes = [];
      const before = this.account.notes.length;
      this.droppedNotes.add(id);
      this.account.notes = this.account.notes.filter((item) => item.id !== id);
      if (this.account.notes.length === before) throw new GameError("That quick note is not yours.");
      this.save();
    }

    deleteAgreement(id) {
      if (!this.me) throw new GameError("Contract not found");
      const index = this.db.contracts.findIndex((item) => item.id === id && item.active);
      if (index < 0) throw new GameError("Contract not found");
      const row = this.db.contracts[index];
      if (!row.accepted) throw new GameError("Only an agreed contract can be deleted");
      if (row.obligorId !== this.me.id && row.recipientId !== this.me.id) {
        throw new GameError("Only the two players on this contract can delete it");
      }
      if (row.obligorId === this.me.id) row.obligorDelete = true;
      else row.recipientDelete = true;
      const removed = row.obligorDelete && row.recipientDelete;
      if (removed) row.active = false;
      this.save();
      return removed ? "removed" : "waiting";
    }

    myDelete(contract) {
      if (!this.me || !contract) return false;
      return contract.obligorId === this.me.id ? !!contract.obligorDelete : !!contract.recipientDelete;
    }

    otherDelete(contract) {
      if (!this.me || !contract) return false;
      return contract.obligorId === this.me.id ? !!contract.recipientDelete : !!contract.obligorDelete;
    }

    createTable(raw, rawName) {
      let code;
      if (String(raw).trim() === "") {
        code = this.freshCode();
      } else {
        code = this.cleanCode(raw);
      }
      const prior = this.db.tables.find((item) => item.code === code);
      if (prior) {
        if (this.codeTaken(code)) throw new GameError("That code is already used.");
        this.removeTable(prior.id);
      }
      const table = { id: uuid(), code, createdAt: nowIso() };
      this.db.tables.push(table);
      for (const property of Catalog.properties) {
        this.db.ownership.push({ tableId: table.id, propertyId: property.id, ownerId: null });
      }
      let name = this.account ? this.account.username : "Player";
      if (rawName != null && String(rawName).trim() !== "") name = this.cleanDisplayName(rawName);
      const color = this.firstFreeColor(table.id);
      const seat = this.newSeat(table.id, name, color, true);
      this.db.seats.push(seat);
      this.enter(seat);
    }

    join(raw, rawName, color) {
      const code = this.cleanCode(raw);
      const table = this.db.tables.find((item) => item.code === code);
      if (!table) throw new GameError("No table uses that code.");
      if (this.account) {
        const existing = this.db.seats.find((item) => item.tableId === table.id && !item.removed && item.accountId === this.account.id);
        if (existing) {
          this.enter(existing);
          return;
        }
      }
      const restored = this.restoreSeat(table.id, rawName, color);
      if (restored) {
        this.enter(restored);
        return;
      }
      const name = this.cleanDisplayName(rawName);
      const active = this.db.seats.filter((item) => item.tableId === table.id && !item.removed);
      if (active.length >= Catalog.maxPlayers) throw new GameError("This table is full.");
      if (active.some((item) => item.color === color)) throw new GameError("That color is taken.");
      if (!Catalog.playerColors.some((item) => item.name === color)) throw new GameError("Pick a color.");
      const seat = this.newSeat(table.id, name, color, false);
      this.db.seats.push(seat);
      this.enter(seat);
    }

    continuePlaying() {
      if (this.me) this.playing = true;
    }

    leave() {
      const tableId = this.table ? this.table.id : null;
      const index = this.db.seats.findIndex((item) => item.id === this.seatId);
      if (index < 0) return;
      this.db.seats[index].removed = true;
      this.db.seats[index].token = uuid();
      this.seatId = null;
      this.playing = false;
      this.storage.removeItem(SEAT_KEY);
      this.shareSlice = tableId ? this.exportSlice(tableId) : null;
      this.save();
    }

    useSeat(id) {
      const seat = this.db.seats.find((item) => item.id === id && !item.removed && item.tableId === this.table?.id);
      if (!seat) return;
      this.enter(seat);
    }

    preview(raw) {
      const trimmed = String(raw).trim().toUpperCase();
      if (trimmed.length !== 4) return "Enter a code to see who is already sitting down.";
      let code = null;
      try { code = this.cleanCode(trimmed); } catch (e) { code = null; }
      const table = code ? this.db.tables.find((item) => item.code === code) : null;
      if (!table) return "No table uses that code.";
      const names = this.db.seats.filter((item) => item.tableId === table.id && !item.removed).map((item) => item.displayName);
      return names.length ? names.join(", ") : "Nobody is sitting down yet.";
    }

    takenColors(raw) {
      let code = null;
      try { code = this.cleanCode(raw); } catch (e) { return []; }
      const table = this.db.tables.find((item) => item.code === code);
      if (!table) return [];
      return this.db.seats.filter((item) => item.tableId === table.id && !item.removed).map((item) => item.color);
    }

    visibleListings() {
      if (!this.me) return [];
      return this.db.listings.filter((listing) => {
        return listing.tableId === this.me.tableId
          && listing.status !== "withdrawn"
          && listing.status !== "sold"
          && !this.db.passes.some((item) => item.playerId === this.me.id && item.listingId === listing.id);
      });
    }

    sellerAlert(listing) {
      return !!this.me && listing.sellerId === this.me.id && listing.status === "pending_sale";
    }

    listingTitle(listing) {
      if (listing.propertyIds.length) {
        return listing.propertyIds.map((id) => Catalog.property(id)?.name).filter(Boolean).join(", ");
      }
      const amount = listing.loanAmount ?? listing.askingPrice ?? 0;
      if (listing.offerKind === "loan") return "Cash loan " + Catalog.money(amount);
      return "Cash " + Catalog.money(amount);
    }

    listableProperties() {
      if (!this.me) return [];
      return Catalog.properties.filter((property) => {
        const owner = this.ownerId(property.id);
        return owner == null || owner === this.me.id;
      });
    }

    createListing(kind, propertyIds, askingPrice, loanAmount, interest, details, wanted) {
      if (!this.me) throw new GameError("Join a table first.");
      if (kind === "property") {
        if (!propertyIds.length) throw new GameError("Select at least one property");
      } else if (kind === "loan") {
        if (loanAmount == null || loanAmount < 1) throw new GameError("Add the amount.");
        if (String(interest).trim() === "") throw new GameError("Add the interest or the terms");
      } else {
        throw new GameError("Choose property or a cash loan");
      }
      const ids = [];
      if (kind === "property") {
        for (const id of propertyIds) {
          if (ids.includes(id)) continue;
          if (!Catalog.property(id)) throw new GameError("Unknown property");
          const owner = this.ownerId(id);
          if (owner != null && owner !== this.me.id) {
            throw new GameError("You do not own " + (Catalog.property(id)?.name || "that"));
          }
          const listed = this.db.listings.some((item) => item.tableId === this.me.tableId && item.propertyIds.includes(id) && item.status !== "withdrawn" && item.status !== "sold");
          if (listed) throw new GameError((Catalog.property(id)?.name || "That") + " is already on the table");
          if (this.ownerId(id) == null) this.claim(id, this.me);
          ids.push(id);
        }
      }
      const price = kind === "property" ? askingPrice : loanAmount;
      if (kind === "loan" && price == null) throw new GameError("Add the amount.");
      const listing = {
        id: uuid(),
        tableId: this.me.tableId,
        sellerId: this.me.id,
        sellerName: this.me.displayName,
        sellerColor: this.me.color,
        offerKind: kind,
        propertyIds: ids,
        askingPrice: price,
        loanAmount: kind === "loan" ? loanAmount : null,
        interest: kind === "loan" ? interest : "",
        details,
        wanted,
        status: "active",
        version: 1,
        createdAt: nowIso(),
        updatedAt: nowIso(),
      };
      this.db.listings.push(listing);
      const label = kind === "loan" ? "a " + Catalog.money(loanAmount ?? 0) + " loan" : this.listingTitle(listing);
      this.postSystem(this.me.displayName + " put " + label + " on the table.");
      this.save();
    }

    updateListing(id, price, details, wanted) {
      if (!this.me) throw new GameError("Listing not found");
      const index = this.db.listings.findIndex((item) => item.id === id && item.tableId === this.me.tableId);
      if (index < 0) throw new GameError("Listing not found");
      if (this.db.listings[index].sellerId !== this.me.id) throw new GameError("Only the seller can edit this listing");
      this.db.listings[index].askingPrice = price;
      if (this.db.listings[index].offerKind !== "property") this.db.listings[index].loanAmount = price;
      this.db.listings[index].details = details;
      this.db.listings[index].wanted = wanted;
      this.db.listings[index].version += 1;
      this.db.listings[index].updatedAt = nowIso();
      if (this.db.listings[index].status === "pending_sale") this.db.listings[index].status = "active";
      this.voidDeals(id);
      this.save();
    }

    withdrawListing(id) {
      if (!this.me) throw new GameError("Only the seller can take this off the table");
      const index = this.db.listings.findIndex((item) => item.id === id && item.sellerId === this.me.id);
      if (index < 0) throw new GameError("Only the seller can take this off the table");
      this.db.listings[index].status = "withdrawn";
      this.voidDeals(id);
      this.save();
    }

    passListing(id) {
      if (!this.me) return;
      if (!this.db.passes.some((item) => item.playerId === this.me.id && item.listingId === id)) {
        this.db.passes.push({ playerId: this.me.id, listingId: id });
        this.save();
      }
    }

    acceptTerms(listingId) {
      if (!this.me) throw new GameError("Listing not found");
      const index = this.db.listings.findIndex((item) => item.id === listingId && item.tableId === this.me.tableId);
      if (index < 0) throw new GameError("Listing not found");
      const listing = this.db.listings[index];
      if (listing.sellerId === this.me.id) throw new GameError("You cannot buy your own listing");
      if (listing.status !== "active") throw new GameError("This listing is not taking offers");
      if (listing.offerKind === "loan" || listing.offerKind === "cash") {
        const offer = {
          id: uuid(), listingId: listing.id, tableId: this.me.tableId,
          buyerId: this.me.id, buyerName: this.me.displayName, fromId: this.me.id, fromName: this.me.displayName,
          cash: listing.loanAmount ?? listing.askingPrice ?? 0, propertyIds: [], equityPercent: 0,
          customTerms: listing.interest, status: "accepted", listingVersion: listing.version, createdAt: nowIso(),
        };
        this.db.offers.push(offer);
        this.db.agreements.push(this.makeAgreement(listing, offer));
        this.db.listings[index].status = "pending_sale";
        this.db.listings[index].updatedAt = nowIso();
        this.banner = "You accepted the terms. Nothing moves until both sides sign and confirm payment.";
      } else {
        if (listing.askingPrice == null) throw new GameError("The seller is taking offers, not a set price.");
        if (this.db.offers.some((item) => item.listingId === listing.id && item.buyerId === this.me.id && item.status === "pending")) {
          throw new GameError("You already have an offer waiting on this listing");
        }
        this.db.offers.push({
          id: uuid(), listingId: listing.id, tableId: this.me.tableId,
          buyerId: this.me.id, buyerName: this.me.displayName, fromId: this.me.id, fromName: this.me.displayName,
          cash: listing.askingPrice, propertyIds: [], equityPercent: 0, customTerms: "", status: "pending",
          listingVersion: listing.version, createdAt: nowIso(),
        });
        this.banner = "Offer sent at " + Catalog.money(listing.askingPrice) + ". Nothing transfers until the seller accepts and the deal is signed and paid.";
      }
      this.save();
    }

    makeOffer(listingId, cash, propertyIds, equity, terms) {
      if (!this.me) throw new GameError("Listing not found");
      const listing = this.db.listings.find((item) => item.id === listingId && item.tableId === this.me.tableId);
      if (!listing) throw new GameError("Listing not found");
      if (listing.sellerId === this.me.id) throw new GameError("You cannot buy your own listing");
      if (listing.status !== "active") throw new GameError("This listing is not taking offers");
      if (cash === 0 && propertyIds.length === 0 && equity === 0 && String(terms).trim() === "") {
        throw new GameError("Add cash, property, equity, or custom terms");
      }
      for (const id of propertyIds) {
        if (this.ownerId(id) !== this.me.id) throw new GameError("You can only offer deeds you own.");
        if (listing.propertyIds.includes(id)) throw new GameError("That deed is the one being sold.");
      }
      this.db.offers.push({
        id: uuid(), listingId: listing.id, tableId: this.me.tableId,
        buyerId: this.me.id, buyerName: this.me.displayName, fromId: this.me.id, fromName: this.me.displayName,
        cash, propertyIds, equityPercent: equity, customTerms: terms,
        status: "pending", listingVersion: listing.version, createdAt: nowIso(),
      });
      this.banner = "Offer sent. Nothing has transferred.";
      this.save();
    }

    offers(listingId) {
      if (!this.me) return [];
      const sellerId = this.db.listings.find((item) => item.id === listingId)?.sellerId;
      return this.db.offers.filter((offer) => {
        return offer.listingId === listingId && offer.status !== "rejected" && (offer.buyerId === this.me.id || sellerId === this.me.id);
      });
    }

    acceptOffer(id) {
      if (!this.me) throw new GameError("Offer not found");
      const index = this.db.offers.findIndex((item) => item.id === id);
      if (index < 0) throw new GameError("Offer not found");
      const offer = this.db.offers[index];
      const listingIndex = this.db.listings.findIndex((item) => item.id === offer.listingId);
      if (listingIndex < 0 || this.db.listings[listingIndex].sellerId !== this.me.id) {
        throw new GameError("Only the seller can accept this offer");
      }
      if (offer.status !== "pending") throw new GameError("That offer is no longer open");
      this.db.offers[index].status = "accepted";
      const listing = this.db.listings[listingIndex];
      this.db.agreements.push(this.makeAgreement(listing, this.db.offers[index]));
      this.db.listings[listingIndex].status = "pending_sale";
      this.db.listings[listingIndex].updatedAt = nowIso();
      this.save();
    }

    rejectOffer(id) {
      if (!this.me) throw new GameError("Offer not found");
      const index = this.db.offers.findIndex((item) => item.id === id);
      if (index < 0) throw new GameError("Offer not found");
      if (this.db.offers[index].fromId !== this.me.id) throw new GameError("Only the player who made this offer can take it off");
      this.db.offers[index].status = "rejected";
      this.save();
    }

    agreement(listingId) {
      if (!this.me) return null;
      return this.db.agreements.find((item) => {
        return item.listingId === listingId
          && (item.status === "awaiting_signatures" || item.status === "awaiting_payment")
          && (item.buyerId === this.me.id || item.sellerId === this.me.id);
      }) || null;
    }

    sign(agreementId) {
      if (!this.me) throw new GameError("Deal not found");
      const index = this.db.agreements.findIndex((item) => item.id === agreementId);
      if (index < 0) throw new GameError("Deal not found");
      const sig = this.db.agreements[index].signatures.findIndex((item) => item.playerId === this.me.id);
      if (sig < 0) throw new GameError("You are not part of this deal");
      this.db.agreements[index].signatures[sig].signedAt = nowIso();
      if (this.db.agreements[index].signatures.every((item) => item.signedAt)) {
        this.db.agreements[index].status = "awaiting_payment";
      }
      this.save();
    }

    confirmHandoff(agreementId) {
      if (!this.me) throw new GameError("Deal not found");
      const index = this.db.agreements.findIndex((item) => item.id === agreementId);
      if (index < 0) throw new GameError("Deal not found");
      if (this.db.agreements[index].status !== "awaiting_payment") throw new GameError("Both players still need to sign.");
      const sig = this.db.agreements[index].signatures.findIndex((item) => item.playerId === this.me.id);
      if (sig < 0) throw new GameError("You are not part of this deal");
      this.db.agreements[index].signatures[sig].paidAt = nowIso();
      if (!this.db.agreements[index].signatures.every((item) => item.paidAt)) {
        this.save();
        return;
      }
      const deal = this.db.agreements[index];
      const offer = this.db.offers.find((item) => item.id === deal.offerId);
      const listing = this.db.listings.find((item) => item.id === deal.listingId);
      if (offer && listing) {
        for (const propertyId of listing.propertyIds) {
          this.setOwner(propertyId, deal.buyerId, deal.tableId);
          if (offer.equityPercent > 0) {
            this.setShare(propertyId, deal.sellerId, offer.equityPercent, deal.tableId);
            this.setShare(propertyId, deal.buyerId, 100 - offer.equityPercent, deal.tableId);
          }
        }
        for (const propertyId of offer.propertyIds) {
          this.setOwner(propertyId, deal.sellerId, deal.tableId);
        }
      }
      const listingIndex = this.db.listings.findIndex((item) => item.id === deal.listingId);
      if (listingIndex >= 0) this.db.listings[listingIndex].status = "sold";
      this.db.agreements[index].status = "completed";
      this.db.agreements[index].completedAt = nowIso();
      this.save();
    }

    declineDeal(agreementId) {
      if (!this.me) throw new GameError("Deal not found");
      const index = this.db.agreements.findIndex((item) => item.id === agreementId);
      if (index < 0) throw new GameError("Deal not found");
      const deal = this.db.agreements[index];
      if (deal.buyerId !== this.me.id && deal.sellerId !== this.me.id) throw new GameError("You are not part of this deal");
      this.db.agreements[index].status = "declined";
      const listingIndex = this.db.listings.findIndex((item) => item.id === deal.listingId && item.status === "pending_sale");
      if (listingIndex >= 0) this.db.listings[listingIndex].status = "active";
      this.save();
    }

    visibleContracts() {
      if (!this.me) return [];
      return this.db.contracts.filter((contract) => {
        if (contract.tableId !== this.me.tableId || !contract.active) return false;
        if (contract.queued) return contract.obligorId === this.me.id;
        if (contract.recipientId) return contract.obligorId === this.me.id || contract.recipientId === this.me.id;
        return contract.obligorId === this.me.id;
      });
    }

    sendContract(propertyIds, recipientId, body, queued, priorId) {
      if (!this.me) throw new GameError("Join a table first.");
      let text = String(body).trim();
      if (!queued && text === "") throw new GameError("Write the contract note.");
      if (Array.from(text).length > 2000) throw new GameError("Keep the note under 2000 characters.");
      if (!propertyIds.length) throw new GameError("Pick a property");
      const recipient = this.db.seats.find((item) => item.id === recipientId && item.tableId === this.me.tableId && !item.removed);
      if (!recipient || recipient.id === this.me.id) throw new GameError("Pick another player");
      const thread = [{ name: this.me.displayName, body: text, at: nowIso() }];
      if (priorId) {
        const prior = this.db.contracts.find((item) => item.id === priorId && item.tableId === this.me.tableId && item.active);
        if (!prior || (prior.obligorId !== this.me.id && prior.recipientId !== this.me.id)) {
          throw new GameError("Contract not found");
        }
        if (prior.accepted) throw new GameError("That contract is already accepted");
        const history = this.contractThread(prior).map((item) => ({ name: item.name, body: item.body, at: item.at }));
        thread.unshift(...history);
        prior.active = false;
      }
      if (thread.length > 1) text = thread.map((item) => item.body).join("\n");
      const names = propertyIds.map((id) => Catalog.property(id)?.name).filter(Boolean);
      let title = names.join(", ");
      if (Array.from(title).length > 80) title = Array.from(title).slice(0, 77).join("") + "...";
      this.db.contracts.push({
        id: uuid(),
        tableId: this.me.tableId,
        propertyIds: propertyIds.slice(),
        title,
        body: text,
        thread: thread.map((item) => ({ name: item.name, body: item.body, at: item.at })),
        quickNotes: [],
        obligorId: this.me.id,
        obligorName: this.me.displayName,
        recipientId: recipient.id,
        recipientName: recipient.displayName,
        accepted: false,
        queued,
        obligorEnd: false,
        recipientEnd: false,
        endRequestedAt: null,
        stayForId: null,
        active: true,
        createdAt: nowIso(),
      });
      const newest = thread[thread.length - 1].body;
      if (this.account && Array.from(newest).length <= 200 && !queued && newest !== "") {
        try { this.addNote(newest); } catch (e) { /* a note failure does not unsend the contract */ }
      }
      this.save();
    }

    contractThread(contract) {
      if (!contract) return [];
      if (Array.isArray(contract.thread) && contract.thread.length) {
        return contract.thread.filter((item) => item && item.body).map((item) => ({
          name: item.name || contract.obligorName || "",
          body: item.body,
          at: item.at || "",
        }));
      }
      if (!contract.body) return [];
      return [{ name: contract.obligorName || "", body: contract.body, at: contract.createdAt || "" }];
    }

    contractNotes(contract) {
      const extras = Array.isArray(contract.quickNotes) ? contract.quickNotes : [];
      return [{ id: "body", body: contract.body || "" }].concat(extras);
    }

    requireContract(id) {
      if (!this.me) throw new GameError("Contract not found");
      const contract = this.db.contracts.find((item) => item.id === id && item.active && item.tableId === this.me.tableId);
      if (!contract || (contract.obligorId !== this.me.id && contract.recipientId !== this.me.id)) {
        throw new GameError("Contract not found");
      }
      if (!Array.isArray(contract.quickNotes)) contract.quickNotes = [];
      return contract;
    }

    addContractNote(id) {
      const contract = this.requireContract(id);
      if (contract.quickNotes.length >= 12) throw new GameError("That contract already has enough quick notes.");
      contract.quickNotes.push({ id: uuid(), body: "" });
      this.save();
    }

    updateContractNote(id, noteId, body) {
      const contract = this.requireContract(id);
      const text = String(body == null ? "" : body).trim();
      if (Array.from(text).length > 2000) throw new GameError("Keep the note under 2000 characters.");
      if (noteId === "body") {
        if (!contract.queued && text === "") throw new GameError("Write the contract note.");
        contract.body = text;
        if (this.account && Array.from(text).length <= 200 && !contract.queued && text !== "") {
          try { this.addNote(text); } catch (e) { /* the contract note still saves */ }
        }
      } else {
        const note = contract.quickNotes.find((item) => item.id === noteId);
        if (!note) throw new GameError("That quick note is not yours.");
        note.body = text;
      }
      this.save();
    }

    removeContractNote(id, noteId) {
      const contract = this.requireContract(id);
      const before = contract.quickNotes.length;
      contract.quickNotes = contract.quickNotes.filter((item) => item.id !== noteId);
      if (contract.quickNotes.length === before) throw new GameError("That quick note is not yours.");
      this.save();
    }

    acceptContract(id) {
      if (!this.me) throw new GameError("Contract not found");
      const index = this.db.contracts.findIndex((item) => item.id === id && item.active);
      if (index < 0) throw new GameError("Contract not found");
      if (this.db.contracts[index].queued) throw new GameError("That offer has not been sent");
      if (this.db.contracts[index].recipientId !== this.me.id) throw new GameError("Only the player who received this offer can accept it");
      this.db.contracts[index].accepted = true;
      this.save();
    }

    denyContract(id) {
      if (!this.me) throw new GameError("Contract not found");
      const index = this.db.contracts.findIndex((item) => item.id === id && item.active);
      if (index < 0) throw new GameError("Contract not found");
      if (this.db.contracts[index].recipientId !== this.me.id) throw new GameError("Only the player who received this offer can deny it");
      this.db.contracts[index].active = false;
      this.save();
    }

    unsendContract(id) {
      if (!this.me) throw new GameError("Contract not found");
      const index = this.db.contracts.findIndex((item) => item.id === id && item.active);
      if (index < 0) throw new GameError("Contract not found");
      if (this.db.contracts[index].obligorId !== this.me.id) throw new GameError("Only the player who sent this contract can unsend it");
      if (this.db.contracts[index].accepted) throw new GameError("That contract is already accepted");
      this.db.contracts[index].active = false;
      this.save();
    }

    exterminate(id) {
      if (!this.me) throw new GameError("Contract not found");
      const index = this.db.contracts.findIndex((item) => item.id === id && item.active);
      if (index < 0) throw new GameError("Contract not found");
      const row = this.db.contracts[index];
      if (row.queued || !row.accepted) throw new GameError("Only an accepted contract can be exterminated");
      if (row.obligorId !== this.me.id && row.recipientId !== this.me.id) {
        throw new GameError("Only the two players on this contract can exterminate it");
      }
      if (row.endRequestedAt && Date.now() - Date.parse(row.endRequestedAt) > 10000) {
        row.obligorEnd = false;
        row.recipientEnd = false;
        row.endRequestedAt = null;
        this.save();
        return "expired";
      }
      if (row.obligorId === this.me.id) row.obligorEnd = true;
      else row.recipientEnd = true;
      const removed = row.obligorEnd && row.recipientEnd;
      if (!row.endRequestedAt) row.endRequestedAt = nowIso();
      if (removed) {
        row.active = false;
        row.endRequestedAt = null;
      }
      this.save();
      return removed ? "removed" : "waiting";
    }

    tick() {
      if (!this.me) return false;
      let changed = false;
      for (const row of this.db.contracts) {
        if (!row.endRequestedAt || !row.active) continue;
        if (Date.now() - Date.parse(row.endRequestedAt) <= 10000) continue;
        const waitingId = row.obligorEnd ? row.recipientId : row.obligorId;
        row.obligorEnd = false;
        row.recipientEnd = false;
        row.endRequestedAt = null;
        row.stayForId = waitingId;
        changed = true;
      }
      if (changed) {
        this.quietSync = true;
        this.save();
        this.quietSync = false;
      }
      return changed;
    }

    clearStay(id) {
      const index = this.db.contracts.findIndex((item) => item.id === id);
      if (index < 0) return;
      this.db.contracts[index].stayForId = null;
      this.save();
    }

    incomingExterminate() {
      if (!this.me) return null;
      return this.db.contracts.find((contract) => {
        return contract.active && contract.accepted && contract.endRequestedAt && this.isParty(contract)
          && !this.myEnd(contract) && this.otherEnd(contract)
          && Date.now() - Date.parse(contract.endRequestedAt) <= 10000;
      }) || null;
    }

    stayContract() {
      if (!this.me) return null;
      return this.db.contracts.find((item) => item.stayForId === this.me.id && item.active && item.accepted) || null;
    }

    get incomingAlert() {
      if (!this.me) return false;
      const seen = new Set(this.db.seen.receiving[this.me.id] || []);
      return this.visibleContracts().some((item) => !item.accepted && !item.queued && item.recipientId === this.me.id && !seen.has(item.id));
    }

    markReceivingSeen() {
      if (!this.me) return;
      const ids = this.visibleContracts().filter((item) => !item.accepted && !item.queued && item.recipientId === this.me.id).map((item) => item.id);
      this.db.seen.receiving[this.me.id] = ids;
      this.save();
    }

    messages(playerId) {
      if (!this.me) return [];
      return this.db.messages.filter((message) => {
        if (message.tableId !== this.me.tableId) return false;
        if (playerId) {
          const pair = [message.senderId, message.recipientId];
          return message.recipientId != null && pair.includes(this.me.id) && pair.includes(playerId);
        }
        return message.recipientId == null;
      }).sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
    }

    sendChat(body, playerId) {
      if (!this.me) throw new GameError("Join a table first.");
      const text = String(body).trim();
      if (!text) throw new GameError("Write a message.");
      if (playerId) {
        const found = this.db.seats.some((item) => item.id === playerId && item.tableId === this.me.tableId && !item.removed && item.id !== this.me.id);
        if (!found) throw new GameError("That player is not at the table.");
      }
      this.db.messages.push({
        id: uuid(),
        tableId: this.me.tableId,
        senderId: this.me.id,
        senderName: this.me.displayName,
        recipientId: playerId || null,
        body: text,
        kind: "chat",
        createdAt: nowIso(),
      });
      this.save();
    }

    get chatAlert() {
      if (!this.me) return false;
      const group = this.messages(null).at(-1);
      if (group && group.senderId !== this.me.id && !this.seen(this.me.id, "group", group.createdAt)) return true;
      for (const other of this.seated) {
        if (other.id === this.me.id) continue;
        const last = this.messages(other.id).at(-1);
        if (last && last.senderId !== this.me.id && !this.seen(this.me.id, other.id, last.createdAt)) return true;
      }
      return false;
    }

    markChat(group, playerId) {
      if (!this.me) return;
      const key = group ? "group" : (playerId || "");
      if (!key) return;
      const latest = (group ? this.messages(null) : this.messages(playerId)).at(-1)?.createdAt || nowIso();
      const book = this.db.seen.chat[this.me.id] || {};
      book[key] = latest;
      this.db.seen.chat[this.me.id] = book;
      this.save();
    }

    myEnd(contract) {
      if (!this.me) return false;
      return contract.obligorId === this.me.id ? contract.obligorEnd : contract.recipientEnd;
    }

    otherEnd(contract) {
      if (!this.me) return false;
      return contract.obligorId === this.me.id ? contract.recipientEnd : contract.obligorEnd;
    }

    addPlayer(name, color) {
      if (!this.table || !this.seatId) throw new GameError("Start a table first.");
      const keep = this.seatId;
      this.join(this.table.code, name, color);
      this.seatId = keep;
      this.playing = true;
      this.storage.setItem(SEAT_KEY, keep);
      this.save();
    }

    accountIndex() {
      return this.db.accounts.findIndex((item) => item.token === this.accountToken);
    }

    isParty(contract) {
      return !!this.me && (contract.obligorId === this.me.id || contract.recipientId === this.me.id);
    }

    seen(seat, key, at) {
      const mark = this.db.seen.chat[seat]?.[key];
      if (!mark) return false;
      return Date.parse(mark) >= Date.parse(at);
    }

    enter(seat) {
      this.seatId = seat.id;
      this.playing = true;
      this.storage.setItem(SEAT_KEY, seat.id);
      this.save();
    }

    newSeat(tableId, name, color, host) {
      return {
        id: uuid(),
        tableId,
        displayName: name,
        color,
        token: uuid(),
        cash: Catalog.startingCash,
        isHost: host,
        removed: false,
        accountId: this.account ? this.account.id : null,
      };
    }

    restoreSeat(tableId, name, color) {
      let index = -1;
      if (this.account) {
        for (let i = this.db.seats.length - 1; i >= 0; i--) {
          const seat = this.db.seats[i];
          if (seat.tableId === tableId && seat.removed && seat.accountId === this.account.id) { index = i; break; }
        }
      } else {
        const folded = fold(String(name).trim());
        for (let i = this.db.seats.length - 1; i >= 0; i--) {
          const seat = this.db.seats[i];
          if (seat.tableId === tableId && seat.removed && !seat.accountId && fold(seat.displayName) === folded) {
            index = i;
            break;
          }
        }
      }
      if (index < 0) return null;
      const active = this.db.seats.filter((item) => item.tableId === tableId && !item.removed);
      if (active.some((item) => item.color === color && item.id !== this.db.seats[index].id)) {
        throw new GameError("That color is taken.");
      }
      const seat = this.db.seats[index];
      seat.removed = false;
      seat.color = color;
      seat.token = uuid();
      if (!seat.accountId && this.account) seat.accountId = this.account.id;
      const typed = String(name).trim();
      if (typed) seat.displayName = Array.from(typed).slice(0, 20).join("");
      return seat;
    }

    firstFreeColor(tableId) {
      const used = new Set(this.db.seats.filter((item) => item.tableId === tableId && !item.removed).map((item) => item.color));
      return Catalog.playerColors.find((item) => !used.has(item.name))?.name || "red";
    }

    freshCode() {
      const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
      for (let n = 0; n < 10; n++) {
        let code = "";
        for (let i = 0; i < 4; i++) code += alphabet[Math.floor(Math.random() * alphabet.length)];
        if (!this.codeTaken(code)) return code;
      }
      throw new GameError("Could not make a code.");
    }

    cleanCode(raw) {
      const code = String(raw).trim().toUpperCase();
      if (code.length !== 4 || !/^[A-Z0-9]{4}$/.test(code)) throw new GameError("Use a 4-character code.");
      return code;
    }

    cleanUsername(raw) {
      const name = String(raw).trim();
      if (!name || Array.from(name).length > 20) throw new GameError("Use a username of 1 to 20 characters.");
      return name;
    }

    cleanPassword(raw) {
      const secret = String(raw);
      if (Array.from(secret).length < 4 || Array.from(secret).length > 64) {
        throw new GameError("Use a password of 4 to 64 characters.");
      }
      return secret;
    }

    cleanDisplayName(raw) {
      const name = String(raw).trim();
      if (!name || Array.from(name).length > 20) throw new GameError("Use a name of 1 to 20 characters.");
      return name;
    }

    cleanNote(raw) {
      const text = String(raw).trim();
      if (!text || Array.from(text).length > 200) throw new GameError("A quick note can be up to 200 characters.");
      return text;
    }

    ownerId(propertyId) {
      if (!this.me) return null;
      return this.db.ownership.find((item) => item.tableId === this.me.tableId && item.propertyId === propertyId)?.ownerId ?? null;
    }

    claim(propertyId, seat) {
      const index = this.db.ownership.findIndex((item) => item.tableId === seat.tableId && item.propertyId === propertyId);
      if (index >= 0) this.db.ownership[index].ownerId = seat.id;
      this.db.shares = this.db.shares.filter((item) => !(item.tableId === seat.tableId && item.propertyId === propertyId));
      this.db.shares.push({ tableId: seat.tableId, propertyId, playerId: seat.id, percent: 100 });
    }

    setOwner(propertyId, playerId, tableId) {
      const index = this.db.ownership.findIndex((item) => item.tableId === tableId && item.propertyId === propertyId);
      if (index >= 0) this.db.ownership[index].ownerId = playerId;
    }

    setShare(propertyId, player, percent, tableId) {
      const index = this.db.shares.findIndex((item) => item.tableId === tableId && item.propertyId === propertyId && item.playerId === player);
      if (index >= 0) this.db.shares[index].percent = percent;
      else this.db.shares.push({ tableId, propertyId, playerId: player, percent });
    }

    makeAgreement(listing, offer) {
      const math = Catalog.loanMath(listing.loanAmount ?? listing.askingPrice, listing.interest);
      const conditions = [listing.details, listing.wanted, offer.customTerms, math].filter((item) => item);
      if (offer.equityPercent > 0) conditions.push("Seller keeps " + offer.equityPercent + "% equity.");
      if (offer.cash > 0 && listing.offerKind === "property") {
        conditions.push("Cash named in the offer: " + Catalog.money(offer.cash) + ". It is handed off in person.");
      }
      const seller = this.db.seats.find((item) => item.id === listing.sellerId);
      const buyer = this.db.seats.find((item) => item.id === offer.buyerId);
      return {
        id: uuid(),
        offerId: offer.id,
        listingId: listing.id,
        tableId: listing.tableId,
        buyerId: offer.buyerId,
        sellerId: listing.sellerId,
        status: "awaiting_signatures",
        conditions: conditions.join("\n"),
        signatures: [
          { playerId: offer.buyerId, playerName: buyer?.displayName || offer.buyerName, role: "buyer", signedAt: null, paidAt: null },
          { playerId: listing.sellerId, playerName: seller?.displayName || listing.sellerName, role: "seller", signedAt: null, paidAt: null },
        ],
        createdAt: nowIso(),
        completedAt: null,
      };
    }

    voidDeals(listingId) {
      for (const offer of this.db.offers) {
        if (offer.listingId === listingId && offer.status === "pending") offer.status = "rejected";
      }
      for (const deal of this.db.agreements) {
        if (deal.listingId === listingId && (deal.status === "awaiting_signatures" || deal.status === "awaiting_payment")) {
          deal.status = "declined";
        }
      }
    }

    postSystem(text) {
      if (!this.me) return;
      this.db.messages.push({
        id: uuid(),
        tableId: this.me.tableId,
        senderId: null,
        senderName: "Table",
        recipientId: null,
        body: text,
        kind: "system",
        createdAt: nowIso(),
      });
    }

    hash(password) {
      const salt = uuid();
      return salt + ":" + sha256Hex(salt + ":" + password);
    }

    verify(password, stored) {
      const parts = String(stored).split(":");
      if (parts.length < 2) return false;
      const salt = parts[0];
      const hex = parts.slice(1).join(":");
      return sha256Hex(salt + ":" + password) === hex;
    }

    load() {
      try {
        const raw = this.storage.getItem(DB_KEY);
        if (!raw) return;
        const saved = JSON.parse(raw);
        if (!saved || !Array.isArray(saved.accounts)) return;
        saved.seen = saved.seen || { receiving: {}, chat: {} };
        saved.seen.receiving = saved.seen.receiving || {};
        saved.seen.chat = saved.seen.chat || {};
        for (const key of ["tables", "seats", "ownership", "shares", "contracts", "listings", "offers", "agreements", "messages", "passes", "quickNotes"]) {
          if (!Array.isArray(saved[key])) saved[key] = [];
        }
        this.db = saved;
        this.restoreArchive();
        this.adoptSharedNotes();
        this.archiveNotes();
        try { this.storage.setItem(DB_KEY, JSON.stringify(this.db)); } catch (e) { /* keep the notes even if the table file is full */ }
      } catch (e) { /* a bad save starts a fresh table */ }
    }

    mergeNote(account, note) {
      if (!account || !note || !note.body) return;
      if (!Array.isArray(account.notes)) account.notes = [];
      const found = account.notes.find((item) => item.id === note.id) || account.notes.find((item) => item.body === note.body);
      const contractIds = Array.isArray(note.contractIds) ? note.contractIds.slice() : [];
      const listingIds = Array.isArray(note.listingIds) ? note.listingIds.slice() : [];
      if (!found) {
        account.notes.push({
          id: note.id || uuid(),
          accountId: account.id,
          body: note.body,
          contractIds,
          listingIds,
          createdAt: note.createdAt || nowIso(),
          updatedAt: note.updatedAt || nowIso(),
        });
        return;
      }
      found.accountId = account.id;
      if (!Array.isArray(found.contractIds)) found.contractIds = [];
      contractIds.forEach((item) => { if (!found.contractIds.includes(item)) found.contractIds.push(item); });
      if (!Array.isArray(found.listingIds)) found.listingIds = [];
      listingIds.forEach((item) => { if (!found.listingIds.includes(item)) found.listingIds.push(item); });
    }

    adoptSharedNotes() {
      const token = this.accountToken || this.storage.getItem(ACCOUNT_KEY);
      const signed = token ? this.db.accounts.find((item) => item.token === token) : null;
      const notes = Array.isArray(this.db.quickNotes) ? this.db.quickNotes.slice() : [];
      const keep = [];
      notes.forEach((note) => {
        if (!note || typeof note !== "object" || !note.body) return;
        const owner = note.accountId ? this.db.accounts.find((item) => item.id === note.accountId) : null;
        if (owner) {
          this.mergeNote(owner, note);
          return;
        }
        if (signed) {
          this.mergeNote(signed, note);
          return;
        }
        keep.push(note);
      });
      this.db.quickNotes = keep;
    }

    readArchive() {
      try {
        const saved = JSON.parse(this.storage.getItem(NOTES_KEY) || "null");
        if (!saved || typeof saved !== "object" || !saved.byAccount || typeof saved.byAccount !== "object") return {};
        return saved.byAccount;
      } catch (e) {
        return {};
      }
    }

    restoreArchive() {
      const book = this.readArchive();
      this.db.accounts.forEach((account) => {
        const saved = book[account.id];
        if (!Array.isArray(saved)) return;
        saved.forEach((note) => this.mergeNote(account, note));
      });
    }

    archiveNotes() {
      const book = this.readArchive();
      this.db.accounts.forEach((account) => {
        const current = Array.isArray(account.notes) ? account.notes : [];
        book[account.id] = current.filter((note) => note && note.body && !this.droppedNotes.has(note.id));
        account.notes = book[account.id];
      });
      try { this.storage.setItem(NOTES_KEY, JSON.stringify({ byAccount: book })); } catch (e) { /* the table file still has the accounts */ }
    }

    save(localOnly) {
      if (this.accountToken) this.storage.setItem(ACCOUNT_KEY, this.accountToken);
      this.archiveNotes();
      try { this.storage.setItem(DB_KEY, JSON.stringify(this.db)); } catch (e) { /* the phone keeps what it can */ }
      const slice = this.shareSlice || (this.table ? this.exportSlice() : null);
      this.shareSlice = null;
      if (!localOnly && slice && typeof this.afterSave === "function") this.afterSave(slice);
    }

    codeTaken(code) {
      const table = this.db.tables.find((item) => item.code === code);
      if (!table) return false;
      return this.db.seats.some((item) => item.tableId === table.id && !item.removed);
    }

    removeTable(id) {
      const seatIds = new Set(this.db.seats.filter((item) => item.tableId === id).map((item) => item.id));
      const listingIds = new Set(this.db.listings.filter((item) => item.tableId === id).map((item) => item.id));
      this.db.tables = this.db.tables.filter((item) => item.id !== id);
      for (const key of ["seats", "ownership", "shares", "contracts", "listings", "offers", "agreements", "messages"]) {
        this.db[key] = this.db[key].filter((item) => item.tableId !== id);
      }
      this.db.passes = this.db.passes.filter((item) => !seatIds.has(item.playerId) && !listingIds.has(item.listingId));
    }

    dropTable() {
      const table = this.table;
      this.seatId = null;
      this.playing = false;
      this.storage.removeItem(SEAT_KEY);
      if (table) this.removeTable(table.id);
      this.save(true);
    }

    exportSlice(tableId) {
      const table = tableId ? this.db.tables.find((item) => item.id === tableId) : this.table;
      if (!table) return null;
      const id = table.id;
      const pick = (rows) => rows.filter((item) => item.tableId === id);
      const seats = pick(this.db.seats);
      const listings = pick(this.db.listings);
      const seatIds = new Set(seats.map((item) => item.id));
      const listingIds = new Set(listings.map((item) => item.id));
      return JSON.parse(JSON.stringify({
        table,
        seats,
        ownership: pick(this.db.ownership),
        shares: pick(this.db.shares),
        contracts: pick(this.db.contracts),
        listings,
        offers: pick(this.db.offers),
        agreements: pick(this.db.agreements),
        messages: pick(this.db.messages),
        passes: this.db.passes.filter((item) => seatIds.has(item.playerId) || listingIds.has(item.listingId)),
      }));
    }

    installSlice(slice) {
      if (!slice || !slice.table || !slice.table.id) return;
      const id = slice.table.id;
      const oldSeats = new Set(this.db.seats.filter((item) => item.tableId === id).map((item) => item.id));
      const oldListings = new Set(this.db.listings.filter((item) => item.tableId === id).map((item) => item.id));
      const drop = (rows) => (rows || []).filter((item) => item.tableId !== id);
      this.db.tables = this.db.tables.filter((item) => item.id !== id && item.code !== slice.table.code);
      this.db.tables.push(slice.table);
      this.db.seats = drop(this.db.seats).concat(slice.seats || []);
      this.db.ownership = drop(this.db.ownership).concat(slice.ownership || []);
      this.db.shares = drop(this.db.shares).concat(slice.shares || []);
      this.db.contracts = drop(this.db.contracts).concat(slice.contracts || []);
      this.db.listings = drop(this.db.listings).concat(slice.listings || []);
      this.db.offers = drop(this.db.offers).concat(slice.offers || []);
      this.db.agreements = drop(this.db.agreements).concat(slice.agreements || []);
      this.db.messages = drop(this.db.messages).concat(slice.messages || []);
      this.db.passes = this.db.passes.filter((item) => !oldSeats.has(item.playerId) && !oldListings.has(item.listingId)).concat(slice.passes || []);
      if (this.seatId && !this.me) {
        this.seatId = null;
        this.playing = false;
        this.storage.removeItem(SEAT_KEY);
      }
      this.save(true);
    }
  }

  function defaultStorage() {
    try {
      if (typeof localStorage !== "undefined" && localStorage && typeof localStorage.getItem === "function") {
        localStorage.getItem(DB_KEY);
        return localStorage;
      }
    } catch (e) { /* private mode or an unavailable store */ }
    return memoryStorage();
  }

  return { Catalog, GameStore, GameError, memoryStorage, strictInt, sha256Hex };
});
