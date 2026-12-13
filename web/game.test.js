const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const { Catalog, GameStore, memoryStorage, sha256Hex } = require("./game.js");

assert.equal(sha256Hex("abc"), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
assert.equal(sha256Hex(""), "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855");
assert.equal(sha256Hex("salt:pá$$"), crypto.createHash("sha256").update("salt:pá$$", "utf8").digest("hex"));

assert.equal(Catalog.properties.length, 28);
assert.equal(Catalog.playerColors.length, 10);
assert.equal(Catalog.maxPlayers, 10);
assert.equal(Catalog.startingCash, 1500);
assert.equal(Catalog.money(1500), "$1,500");
assert.equal(Catalog.money(10), "$10");
assert.equal(Catalog.money(10.5), "$10.50");
assert.equal(Catalog.loanMath(500, "10"), "$500 + $50 interest = $550 total");
assert.equal(Catalog.loanMath(500, "10%"), "$500 + $50 interest = $550 total");
assert.equal(Catalog.loanMath(100, "12.5"), "$100 + $12.50 interest = $112.50 total");
assert.equal(Catalog.loanMath(100, "10.333"), "$100 + $10.33 interest = $110.33 total");
assert.equal(Catalog.loanMath(1, "33.333"), "$1 + $0.33 interest = $1.33 total");
assert.equal(Catalog.loanMath(null, "10"), "");
assert.equal(Catalog.loanMath(0, "10"), "");
assert.equal(Catalog.loanMath(100, ""), "");
assert.equal(Catalog.loanMath(100, "nope"), "");
assert.equal(Catalog.loanMath(1000, "100"), "$1,000 + $1,000 interest = $2,000 total");
assert.equal(Catalog.property("boardwalk").name, "Boardwalk");
assert.equal(Catalog.property("boardwalk").basePrice, 400);

function fails(fn) {
  try { fn(); } catch (error) { return error.message; }
  throw new Error("expected a failure");
}

function seat(store, name) {
  return store.db.seats.find((item) => item.displayName === name && !item.removed);
}

function owner(store, propertyId) {
  return store.db.ownership.find((item) => item.propertyId === propertyId)?.ownerId ?? null;
}

{
  const store = new GameStore(memoryStorage());
  assert.equal(fails(() => store.register("", "secret")), "Use a username of 1 to 20 characters.");
  assert.equal(fails(() => store.register("Ace", "no")), "Use a password of 4 to 64 characters.");
  store.register("José", "secret");
  assert.equal(store.account.username, "José");
  assert.equal(fails(() => store.register("jose", "secret")), "That username is already used.");
  store.signOutAccount();
  assert.equal(store.account, null);
  assert.equal(fails(() => store.login("jose", "wrong")), "That username or password is wrong.");
  store.login("JOSE", "secret");
  assert.equal(store.account.username, "José");
  const again = new GameStore(store.storage);
  assert.equal(again.playing, false);
  assert.equal(again.account.username, "José");
}

{
  const store = new GameStore(memoryStorage());
  assert.equal(store.preview("ab"), "Enter a code to see who is already sitting down.");
  store.createTable("");
  assert.equal(store.playing, true);
  assert.equal(store.table.code.length, 4);
  assert.equal(store.me.displayName, "Player");
  assert.equal(store.me.color, "red");
  assert.equal(store.me.isHost, true);
  assert.equal(store.me.cash, 1500);
  assert.equal(store.db.ownership.length, 28);
  assert.equal(store.preview(store.table.code), "Player");
  const code = store.table.code;
  assert.equal(fails(() => store.createTable(code)), "That code is already used.");
  assert.equal(fails(() => store.join("NO!!", "Bea", "blue")), "Use a 4-character code.");
  assert.equal(fails(() => store.join("ZZZZ", "Bea", "blue")), "No table uses that code.");
  store.leave();
  assert.equal(store.playing, false);
  assert.equal(store.me, null);
  store.join(code, "Player", "blue");
  assert.equal(store.me.color, "blue");
  assert.equal(store.db.seats.filter((item) => !item.removed).length, 1);
  store.leave();
  store.createTable(code);
  assert.equal(store.table.code, code);
  assert.equal(store.db.seats.filter((item) => !item.removed).length, 1);
  store.leave();
  store.join(code, "Cam", "blue");
  assert.equal(fails(() => store.join(code, "Player", "blue")), "That color is taken.");
  assert.equal(store.me.displayName, "Cam");
}

{
  const store = new GameStore(memoryStorage());
  store.createTable("play");
  const host = store.me.id;
  assert.equal(fails(() => store.addPlayer("", "blue")), "Use a name of 1 to 20 characters.");
  store.addPlayer("Bea", "blue");
  assert.equal(store.me.id, host);
  assert.equal(seat(store, "Bea").color, "blue");
  assert.deepEqual(store.takenColors("play"), ["red", "blue"]);
  assert.equal(fails(() => store.addPlayer("Cam", "blue")), "That color is taken.");
  assert.equal(fails(() => store.addPlayer("Cam", "plaid")), "Pick a color.");
  store.useSeat(seat(store, "Bea").id);
  assert.equal(store.me.displayName, "Bea");
  store.useSeat(host);
  const colors = ["green", "yellow", "orange", "purple", "black", "brown", "pink", "teal"];
  colors.forEach((color, index) => store.addPlayer("P" + index, color));
  assert.equal(store.seated.length, 10);
  assert.equal(fails(() => store.addPlayer("Extra", "red")), "This table is full.");
}

{
  const store = new GameStore(memoryStorage());
  store.register("Ace", "secret");
  store.createTable("acct");
  const before = store.db.seats.length;
  store.addPlayer("Bea", "blue");
  assert.equal(store.db.seats.length, before);
  store.signOutAccount();
  store.addPlayer("Bea", "blue");
  assert.equal(seat(store, "Bea").displayName, "Bea");
  store.leave();
  store.login("Ace", "secret");
  store.join("acct", "Someone", "green");
  assert.equal(store.me.displayName, "Someone");
  assert.equal(store.me.color, "green");
  assert.equal(store.db.seats.filter((item) => !item.removed && item.accountId === store.account.id).length, 1);
}

{
  const store = new GameStore(memoryStorage());
  store.createTable("mkt1");
  store.addPlayer("Bea", "blue");
  const bea = seat(store, "Bea").id;
  assert.equal(fails(() => store.createListing("other", [], null, null, "", "", "")), "Choose property or a cash loan");
  assert.equal(fails(() => store.createListing("property", [], null, null, "", "", "")), "Select at least one property");
  assert.equal(fails(() => store.createListing("loan", [], null, null, "", "", "")), "Add the amount.");
  assert.equal(fails(() => store.createListing("loan", [], null, 500, "  ", "", "")), "Add the interest or the terms");
  store.createListing("property", ["mediterranean", "baltic"], 2500, null, "", "No hotels", "Park Place");
  assert.equal(owner(store, "mediterranean"), store.me.id);
  assert.equal(store.db.shares.find((item) => item.propertyId === "mediterranean").percent, 100);
  assert.equal(store.listingTitle(store.visibleListings()[0]), "Mediterranean Avenue, Baltic Avenue");
  assert.equal(fails(() => store.createListing("property", ["mediterranean"], 1, null, "", "", "")), "Mediterranean Avenue is already on the table");
  store.useSeat(bea);
  assert.equal(fails(() => store.createListing("property", ["baltic"], 1, null, "", "", "")), "You do not own Baltic Avenue");
  const listing = store.visibleListings()[0];
  store.useSeat(store.db.seats.find((item) => item.isHost).id);
  store.updateListing(listing.id, null, "No hotels", "Park Place");
  store.useSeat(bea);
  assert.equal(fails(() => store.acceptTerms(listing.id)), "The seller is taking offers, not a set price.");
  store.useSeat(store.db.seats.find((item) => item.isHost).id);
  store.updateListing(listing.id, 900, "No hotels", "Park Place");
  store.useSeat(bea);
  store.acceptTerms(listing.id);
  assert.match(store.banner, /Offer sent at \$900/);
  assert.equal(owner(store, "mediterranean"), store.db.seats.find((item) => item.isHost).id);
  const offer = store.offers(listing.id)[0];
  assert.equal(offer.status, "pending");
  assert.equal(fails(() => store.acceptOffer(offer.id)), "Only the seller can accept this offer");
  store.rejectOffer(offer.id);
  assert.equal(store.offers(listing.id).length, 0);
  store.passListing(listing.id);
  assert.equal(store.visibleListings().length, 0);
  store.useSeat(store.db.seats.find((item) => item.isHost).id);
  assert.equal(store.visibleListings().length, 1);
}

{
  const store = new GameStore(memoryStorage());
  store.createTable("deal");
  store.addPlayer("Bea", "blue");
  const host = store.me.id;
  store.createListing("property", ["park_place"], 350, null, "", "As is", "");
  store.useSeat(seat(store, "Bea").id);
  store.createListing("property", ["boardwalk"], null, null, "", "", "");
  store.withdrawListing(store.db.listings.find((item) => item.propertyIds.includes("boardwalk")).id);
  assert.equal(owner(store, "boardwalk"), store.me.id);
  const listing = store.db.listings.find((item) => item.propertyIds.includes("park_place"));
  assert.equal(fails(() => store.makeOffer(listing.id, 0, [], 0, "  ")), "Add cash, property, equity, or custom terms");
  assert.equal(fails(() => store.makeOffer(listing.id, 0, ["park_place"], 0, "")), "You can only offer deeds you own.");
  store.makeOffer(listing.id, 200, ["boardwalk"], 40, "Split it");
  assert.equal(store.banner, "Offer sent. Nothing has transferred.");
  assert.equal(fails(() => store.acceptTerms(listing.id)), "You already have an offer waiting on this listing");
  const offer = store.db.offers.at(-1);
  store.useSeat(host);
  assert.equal(store.sellerAlert(listing), false);
  store.acceptOffer(offer.id);
  assert.equal(store.db.listings.find((item) => item.id === listing.id).status, "pending_sale");
  assert.equal(store.sellerAlert(store.db.listings.find((item) => item.id === listing.id)), true);
  const deal = store.agreement(listing.id);
  assert.match(deal.conditions, /Seller keeps 40% equity/);
  assert.match(deal.conditions, /Cash named in the offer: \$200/);
  store.sign(deal.id);
  assert.equal(store.agreement(listing.id).status, "awaiting_signatures");
  assert.equal(fails(() => store.confirmHandoff(deal.id)), "Both players still need to sign.");
  store.useSeat(seat(store, "Bea").id);
  store.sign(deal.id);
  assert.equal(store.agreement(listing.id).status, "awaiting_payment");
  store.confirmHandoff(deal.id);
  assert.equal(store.db.agreements.find((item) => item.id === deal.id).status, "awaiting_payment");
  assert.equal(owner(store, "park_place"), host);
  store.useSeat(host);
  store.confirmHandoff(deal.id);
  assert.equal(owner(store, "park_place"), seat(store, "Bea").id);
  assert.equal(owner(store, "boardwalk"), host);
  const shares = store.db.shares.filter((item) => item.propertyId === "park_place");
  assert.equal(shares.find((item) => item.playerId === host).percent, 40);
  assert.equal(shares.find((item) => item.playerId === seat(store, "Bea").id).percent, 60);
  assert.equal(store.db.listings.find((item) => item.id === listing.id).status, "sold");
  assert.equal(store.visibleListings().length, 0);
  for (const person of store.db.seats) assert.equal(person.cash, 1500);
}

{
  const store = new GameStore(memoryStorage());
  store.createTable("loan");
  store.addPlayer("Bea", "blue");
  const host = store.me.id;
  const math = Catalog.loanMath(500, "10%");
  store.createListing("loan", [], null, 500, "10%", math, "Pay next turn");
  assert.equal(store.listingTitle(store.visibleListings()[0]), "Cash loan $500");
  assert.match(store.messages(null).at(-1).body, /put a \$500 loan on the table/);
  store.useSeat(seat(store, "Bea").id);
  store.acceptTerms(store.visibleListings()[0].id);
  assert.equal(store.banner, "You accepted the terms. Nothing moves until both sides sign and confirm payment.");
  const deal = store.agreement(store.db.listings[0].id);
  assert.equal(deal.status, "awaiting_signatures");
  assert.match(deal.conditions, /\$500 \+ \$50 interest/);
  store.useSeat(host);
  store.declineDeal(deal.id);
  assert.equal(store.db.listings[0].status, "active");
  store.useSeat(seat(store, "Bea").id);
  store.acceptTerms(store.db.listings[0].id);
  store.useSeat(host);
  store.updateListing(store.db.listings[0].id, 700, "changed", "sooner");
  assert.equal(store.db.listings[0].status, "active");
  assert.equal(store.db.listings[0].loanAmount, 700);
  assert.equal(store.db.agreements.at(-1).status, "declined");
  assert.equal(store.db.offers.at(-1).status, "accepted");
  store.withdrawListing(store.db.listings[0].id);
  assert.equal(store.visibleListings().length, 0);
}

{
  const store = new GameStore(memoryStorage());
  store.register("Ace", "secret");
  store.createTable("note");
  store.signOutAccount();
  store.addPlayer("Bea", "blue");
  store.login("Ace", "secret");
  const bea = seat(store, "Bea").id;
  assert.equal(fails(() => store.sendContract([], bea, "hi", false, null)), "Pick a property");
  assert.equal(fails(() => store.sendContract(["boardwalk"], bea, "  ", false, null)), "Write the contract note.");
  assert.equal(fails(() => store.sendContract(["boardwalk"], store.me.id, "hi", false, null)), "Pick another player");
  store.sendContract(["boardwalk", "park_place"], bea, "No rent this turn", true, null);
  assert.equal(store.account.notes.length, 0);
  store.useSeat(bea);
  assert.equal(store.visibleContracts().length, 0);
  assert.equal(store.incomingAlert, false);
  store.useSeat(store.db.seats.find((item) => item.isHost).id);
  const queued = store.visibleContracts()[0];
  store.unsendContract(queued.id);
  store.sendContract(["boardwalk"], bea, "No rent this turn", false, null);
  assert.equal(store.account.notes[0].body, "No rent this turn");
  const noted = store.visibleContracts().find((item) => item.body === "No rent this turn");
  store.addContractNote(noted.id);
  assert.equal(noted.quickNotes.length, 1);
  store.updateContractNote(noted.id, noted.quickNotes[0].id, "Pay next turn");
  assert.equal(noted.quickNotes[0].body, "Pay next turn");
  assert.equal(store.contractNotes(noted).length, 2);
  store.removeContractNote(noted.id, noted.quickNotes[0].id);
  assert.equal(noted.quickNotes.length, 0);
  assert.equal(fails(() => store.removeContractNote(noted.id, "missing")), "That quick note is not yours.");
  store.sendContract(["park_place"], bea, "No rent this turn", false, null);
  assert.equal(store.account.notes.length, 1);
  store.useSeat(bea);
  assert.equal(store.incomingAlert, true);
  const incoming = store.visibleContracts()[0];
  store.markReceivingSeen();
  assert.equal(store.incomingAlert, false);
  store.acceptContract(incoming.id);
  assert.equal(fails(() => store.unsendContract(incoming.id)), "Only the player who sent this contract can unsend it");
  store.useSeat(store.db.seats.find((item) => item.isHost).id);
  assert.equal(fails(() => store.unsendContract(incoming.id)), "That contract is already accepted");
  const open = store.visibleContracts().find((item) => !item.accepted);
  store.useSeat(bea);
  store.denyContract(open.id);
  assert.equal(store.visibleContracts().some((item) => item.id === open.id), false);
  const accepted = store.visibleContracts().find((item) => item.accepted);
  assert.equal(store.exterminate(accepted.id), "waiting");
  store.useSeat(store.db.seats.find((item) => item.isHost).id);
  assert.ok(store.incomingExterminate());
  accepted.endRequestedAt = new Date(Date.now() - 11000).toISOString();
  assert.equal(store.exterminate(accepted.id), "expired");
  assert.equal(store.exterminate(accepted.id), "waiting");
  store.useSeat(bea);
  assert.equal(store.exterminate(accepted.id), "removed");
  assert.equal(accepted.active, false);
}

{
  const store = new GameStore(memoryStorage());
  store.createTable("time");
  store.addPlayer("Bea", "blue");
  const host = store.me.id;
  const bea = seat(store, "Bea").id;
  store.sendContract(["illinois"], bea, "One turn", false, null);
  store.useSeat(bea);
  const contract = store.visibleContracts()[0];
  store.acceptContract(contract.id);
  store.exterminate(contract.id);
  contract.endRequestedAt = new Date(Date.now() - 11000).toISOString();
  assert.equal(store.tick(), true);
  assert.equal(contract.stayForId, host);
  assert.equal(contract.obligorEnd, false);
  store.useSeat(host);
  assert.equal(store.stayContract().id, contract.id);
  store.clearStay(contract.id);
  assert.equal(store.stayContract(), null);
}

{
  const store = new GameStore(memoryStorage());
  store.createTable("chat");
  store.addPlayer("Bea", "blue");
  const host = store.me.id;
  const bea = seat(store, "Bea").id;
  store.createListing("property", ["states"], 140, null, "", "", "");
  assert.equal(store.chatAlert, true);
  store.markChat(true, null);
  assert.equal(store.chatAlert, false);
  store.useSeat(bea);
  assert.equal(store.chatAlert, true);
  store.markChat(true, null);
  assert.equal(store.chatAlert, false);
  store.useSeat(host);
  store.sendChat("hello table", null);
  store.sendChat("psst", bea);
  assert.equal(fails(() => store.sendChat("  ", null)), "Write a message.");
  store.useSeat(bea);
  assert.equal(store.messages(null).some((item) => item.body === "hello table"), true);
  assert.equal(store.messages(host).some((item) => item.body === "psst"), true);
  assert.equal(store.messages(null).some((item) => item.body === "psst"), false);
  assert.equal(store.chatAlert, true);
  store.markChat(true, null);
  assert.equal(store.chatAlert, true);
  store.markChat(false, host);
  assert.equal(store.chatAlert, false);
}

{
  const store = new GameStore(memoryStorage());
  store.register("Ace", "secret");
  assert.equal(fails(() => store.addNote("")), "A quick note can be up to 200 characters.");
  assert.equal(fails(() => store.addNote("x".repeat(201))), "A quick note can be up to 200 characters.");
  for (let i = 0; i < 25; i++) store.addNote("note " + i);
  assert.equal(store.account.notes.length, 24);
  assert.equal(store.account.notes[0].body, "note 24");
  assert.equal(store.account.notes.some((item) => item.body === "note 0"), false);
  const id = store.account.notes[0].id;
  store.updateNote(id, "rewritten");
  assert.equal(store.account.notes[0].body, "rewritten");
  store.deleteNote(id);
  assert.equal(store.account.notes.length, 23);
  store.signOutAccount();
  assert.equal(fails(() => store.deleteNote(id)), "That quick note is not yours.");
}

{
  const store = new GameStore(memoryStorage());
  store.createTable("back");
  store.addPlayer("Bea", "blue");
  store.sendContract(["ventnor"], seat(store, "Bea").id, "First draft", false, null);
  const prior = store.visibleContracts()[0];
  store.useSeat(seat(store, "Bea").id);
  store.sendContract(["ventnor"], prior.obligorId, "Plus tax", false, prior.id);
  assert.equal(prior.active, false);
  const counter = store.visibleContracts()[0];
  assert.match(counter.body, /First draft\nPlus tax/);
  assert.equal(counter.obligorName, "Bea");
  assert.deepEqual(counter.thread.map((item) => item.body), ["First draft", "Plus tax"]);
  assert.equal(counter.thread[0].name, "Player");
  assert.equal(counter.thread[1].name, "Bea");
  const ada = prior.obligorId;
  store.useSeat(ada);
  store.sendContract(["ventnor"], counter.obligorId, "Deal", false, counter.id);
  const again = store.visibleContracts()[0];
  assert.deepEqual(again.thread.map((item) => item.body), ["First draft", "Plus tax", "Deal"]);
  assert.equal(again.body, "First draft\nPlus tax\nDeal");
}

{
  const host = new GameStore(memoryStorage());
  host.register("Ace", "secret");
  host.createTable("sync");
  const slice = host.exportSlice();
  assert.equal(slice.table.code, "SYNC");
  assert.equal(slice.accounts, undefined);
  assert.equal(JSON.stringify(slice).includes("secret"), false);
  const guest = new GameStore(memoryStorage());
  guest.installSlice(slice);
  assert.equal(guest.preview("sync"), "Ace");
  guest.join("sync", "Bea", "blue");
  host.installSlice(guest.exportSlice());
  assert.deepEqual(host.seated.map((item) => item.displayName), ["Ace", "Bea"]);
  assert.equal(host.account.username, "Ace");
}

{
  const storage = memoryStorage();
  storage.setItem("monopolyContractTable", JSON.stringify({
    accounts: [{ id: "a1", username: "Ada", usernameKey: "ada", passwordHash: "hash", token: "tok", notes: [{ id: "n1", body: "saved note" }] }],
  }));
  const kept = new GameStore(storage);
  assert.equal(kept.db.accounts.length, 1);
  assert.equal(kept.db.accounts[0].notes[0].body, "saved note");
  assert.equal(Array.isArray(kept.db.quickNotes), true);
  kept.register("Bea", "secret");
  assert.equal(kept.db.accounts.length, 2);
  assert.equal(kept.db.accounts[0].username, "Ada");
}

{
  const store = new GameStore(memoryStorage());
  store.createTable("note", "Ada");
  assert.equal(store.me.displayName, "Ada");
  store.addPlayer("Bea", "blue");
  store.sendContract(["boardwalk"], seat(store, "Bea").id, "Deal", false, null);
  const contract = store.visibleContracts()[0];
  store.register("Ada", "secret1");
  store.saveTableNote(null, "Pay Friday", [contract.id]);
  store.sendContract(["park_place"], seat(store, "Bea").id, "Other", false, null);
  const other = store.visibleContracts().find((item) => item.body === "Other");
  const note = store.tableNotes().find((item) => item.body === "Pay Friday");
  store.saveTableNote(note.id, "Pay Friday", [contract.id, other.id]);
  assert.equal(store.notesOnContract(contract.id)[0].body, "Pay Friday");
  assert.equal(store.notesOnContract(other.id)[0].id, note.id);
  const slice = store.exportSlice();
  assert.equal(slice.quickNotes, undefined);
  assert.equal(slice.accounts, undefined);
  const guest = new GameStore(memoryStorage());
  guest.installSlice(slice);
  guest.register("Bea", "secret2");
  assert.equal(guest.tableNotes().length, 0);
  assert.equal(store.tableNotes().some((item) => item.body === "Pay Friday"), true);
  store.deleteTableNote(note.id);
  assert.equal(store.tableNotes().some((item) => item.id === note.id), false);
}

{
  const store = new GameStore(memoryStorage());
  store.createTable("pin1", "Ada");
  store.addPlayer("Bea", "blue");
  store.register("Ada", "secret1");
  store.sendContract(["boardwalk"], seat(store, "Bea").id, "Deal", false, null);
  const contract = store.visibleContracts()[0];
  store.saveTableNote(null, "Pay Friday", []);
  const note = store.tableNotes()[0];
  store.attachTableNote(note.id, contract.id);
  assert.equal(store.notesOnContract(contract.id)[0].body, "Pay Friday");
  store.createListing("loan", [], null, 1000, "100%", "", "");
  const listing = store.visibleListings()[0];
  store.attachListingNote(note.id, listing.id);
  assert.equal(store.notesOnListing(listing.id)[0].id, note.id);
  assert.equal(store.notesOnContract(contract.id).length, 1);
  const slice = store.exportSlice();
  assert.equal(slice.quickNotes, undefined);
  const guest = new GameStore(memoryStorage());
  guest.register("Bea", "secret2");
  guest.installSlice(slice);
  assert.equal(guest.tableNotes().length, 0);
  assert.equal(store.notesOnListing(listing.id)[0].body, "Pay Friday");
}

{
  const storage = memoryStorage();
  storage.setItem("monopolyContractAccount", "tok");
  storage.setItem("monopolyContractTable", JSON.stringify({
    accounts: [{ id: "a1", username: "Ada", usernameKey: "ada", passwordHash: "hash", token: "tok", notes: [{ id: "n1", body: "saved note" }] }],
    quickNotes: [{ id: "q1", tableId: "t1", body: "Pay Friday", contractIds: ["c1"] }],
    tables: [], seats: [], ownership: [], shares: [], contracts: [], listings: [], offers: [], agreements: [], messages: [], passes: [],
    seen: { receiving: {}, chat: {} },
  }));
  storage.setItem("monopolyContractLogin", JSON.stringify({ username: "Ada", password: "secret" }));
  const kept = new GameStore(storage);
  assert.equal(kept.account.username, "Ada");
  assert.equal(kept.account.notes.some((item) => item.body === "saved note"), true);
  assert.equal(kept.account.notes.some((item) => item.body === "Pay Friday"), true);
  kept.installSlice({
    table: { id: "t1", code: "NOTE" },
    seats: [],
    quickNotes: [{ id: "q2", body: "Not yours" }],
    contracts: [],
  });
  assert.equal(kept.account.notes.some((item) => item.body === "Pay Friday"), true);
  assert.equal(kept.account.notes.some((item) => item.body === "saved note"), true);
  assert.equal(kept.tableNotes().some((item) => item.body === "Not yours"), false);
  assert.equal(JSON.parse(storage.getItem("monopolyContractLogin")).username, "Ada");
}

{
  const store = new GameStore(memoryStorage());
  store.createTable("del1", "Ada");
  store.addPlayer("Bea", "blue");
  const ada = store.me.id;
  const bea = seat(store, "Bea").id;
  store.sendContract(["boardwalk"], bea, "Keep it", false, null);
  store.useSeat(bea);
  const contract = store.visibleContracts()[0];
  store.acceptContract(contract.id);
  assert.equal(store.deleteAgreement(contract.id), "waiting");
  assert.equal(contract.active, true);
  store.useSeat(ada);
  assert.equal(store.otherDelete(contract), true);
  assert.equal(store.deleteAgreement(contract.id), "removed");
  assert.equal(contract.active, false);
}

console.log("game rules ok");
