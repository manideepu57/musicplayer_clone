/* ============================= DATA ============================= */

const SAMPLE_SRC = [
  "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3",
  "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3",
  "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-3.mp3",
  "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-4.mp3",
  "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-5.mp3",
  "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-6.mp3",
  "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-7.mp3",
  "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-8.mp3",
];

function cover(seed){ return `https://picsum.photos/seed/${seed}/300/300`; }

const RAW_TRACKS = [
  ["Amber Skyline","Nova Tide","Coastal Nights",0],
  ["Paper Lanterns","The Wandering Hours","Paper Lanterns",1],
  ["Static Bloom","Kilo Vale","Neon Fields",2],
  ["Glass Horizon","Nova Tide","Coastal Nights",3],
  ["Midnight Transit","Echo Parade","City Sleep",4],
  ["Velvet Static","Kilo Vale","Neon Fields",5],
  ["Low Tide Fever","Nova Tide","Coastal Nights",6],
  ["Cardboard Kingdoms","The Wandering Hours","Paper Lanterns",7],
  ["Analog Ghosts","Echo Parade","City Sleep",0],
  ["Marigold","The Sunday Sessions","Marigold EP",1],
  ["Frostline","Kilo Vale","Neon Fields",2],
  ["Rooftop Static","Echo Parade","City Sleep",3],
  ["Slow Bloom","The Sunday Sessions","Marigold EP",4],
  ["Copper Rain","Nova Tide","Coastal Nights",5],
  ["Hallway Light","The Wandering Hours","Paper Lanterns",6],
  ["Faded Postcards","The Sunday Sessions","Marigold EP",7],
  ["Blue Static Hymn","Kilo Vale","Neon Fields",0],
  ["Departure Lounge","Echo Parade","City Sleep",1],
  ["Wildflower Radio","The Sunday Sessions","Marigold EP",2],
  ["Northbound","Nova Tide","Coastal Nights",3],
  ["Quiet Machinery","Kilo Vale","Neon Fields",4],
  ["Second Sunrise","The Wandering Hours","Paper Lanterns",5],
  ["Harborlight","Echo Parade","City Sleep",6],
  ["Afterglow Drive","Nova Tide","Coastal Nights",7],
];

const TRACKS = RAW_TRACKS.map((t, i) => ({
  id: "t" + i,
  title: t[0],
  artist: t[1],
  album: t[2],
  src: SAMPLE_SRC[t[3]],
  cover: cover("alb" + (i % 8)),
  duration: 0, // filled in on metadata load
}));

function byIds(ids){ return ids.map(id => TRACKS.find(t => t.id === id)).filter(Boolean); }

const PLAYLISTS = [
  { id:"p-daily", name:"Daily Mix 1", desc:"Nova Tide, Kilo Vale and more", color:"#e0784f", trackIds: TRACKS.filter(t=>t.artist==="Nova Tide"||t.artist==="Kilo Vale").map(t=>t.id) },
  { id:"p-chill", name:"Chill Vibes", desc:"Relax and unwind", color:"#4f7de0", trackIds: TRACKS.filter(t=>t.album==="Coastal Nights"||t.album==="Marigold EP").map(t=>t.id) },
  { id:"p-indie", name:"Indie Discoveries", desc:"Fresh indie cuts", color:"#a24fe0", trackIds: TRACKS.filter(t=>t.artist==="The Wandering Hours"||t.artist==="The Sunday Sessions").map(t=>t.id) },
  { id:"p-night", name:"Late Night", desc:"For after hours", color:"#e04f8f", trackIds: TRACKS.filter(t=>t.album==="City Sleep"||t.album==="Neon Fields").map(t=>t.id) },
  { id:"p-pump", name:"Workout Pump", desc:"Energy to move", color:"#4fe0a0", trackIds: TRACKS.filter((_,i)=>i%3===0).map(t=>t.id) },
];

/* ============================= STATE ============================= */

const state = {
  view: { type:"home" },
  history: [{ type:"home" }],
  historyIndex: 0,
  queue: TRACKS.map(t=>t.id),
  currentIndex: -1,
  isPlaying:false,
  isShuffle:false,
  repeatMode:0, // 0 off, 1 all, 2 one
  volume:0.8,
  isMuted:false,
  liked: new Set(),
  userPlaylists: [],
  playedHistory: [], // shuffle back-history
};

let allPlaylists = () => [...PLAYLISTS, ...state.userPlaylists];

/* ============================= DOM ============================= */

const $ = sel => document.querySelector(sel);
const audio = $("#audio");
const contentEl = $("#content");
const playlistListEl = $("#playlistList");
const toastEl = $("#toast");

function toast(msg){
  toastEl.textContent = msg;
  toastEl.classList.add("show");
  clearTimeout(toast._t);
  toast._t = setTimeout(()=>toastEl.classList.remove("show"), 2200);
}

function fmtTime(sec){
  if(!isFinite(sec) || sec < 0) sec = 0;
  const m = Math.floor(sec/60);
  const s = Math.floor(sec%60).toString().padStart(2,"0");
  return `${m}:${s}`;
}

/* ============================= AUTH ============================= */
/* Demo-only client-side auth: accounts and passwords are stored in this
   browser's localStorage. There is no server, so this is NOT secure and
   should not be used as-is for a real product — it exists purely so the
   register / sign in / logout flow works end-to-end in a static project. */

const USERS_KEY = "musicplayer_users_v1";
const SESSION_KEY = "musicplayer_session_v1";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^\+?[0-9]{7,15}$/;

let authMethod = "email"; // 'email' | 'phone' — which field is showing
let authMode = "register"; // 'register' | 'login' — which form is showing

function getUsers(){
  try { return JSON.parse(localStorage.getItem(USERS_KEY)) || []; }
  catch(e){ return []; }
}
function saveUsers(users){
  localStorage.setItem(USERS_KEY, JSON.stringify(users));
}
function getSession(){
  try { return JSON.parse(localStorage.getItem(SESSION_KEY)); }
  catch(e){ return null; }
}
function setSession(userId){
  localStorage.setItem(SESSION_KEY, JSON.stringify({ userId }));
}
function clearSession(){
  localStorage.removeItem(SESSION_KEY);
}
function currentUser(){
  const session = getSession();
  if(!session) return null;
  return getUsers().find(u => u.id === session.userId) || null;
}

function loadUserData(userId){
  try {
    const raw = localStorage.getItem("musicplayer_data_" + userId);
    if(!raw) return { liked: [], userPlaylists: [] };
    const parsed = JSON.parse(raw);
    return { liked: parsed.liked || [], userPlaylists: parsed.userPlaylists || [] };
  } catch(e){ return { liked: [], userPlaylists: [] }; }
}
function saveUserData(){
  const session = getSession();
  if(!session) return; // not logged in — nothing to persist to
  const data = { liked: [...state.liked], userPlaylists: state.userPlaylists };
  localStorage.setItem("musicplayer_data_" + session.userId, JSON.stringify(data));
}

function showAuthOverlay(mode){
  authMode = mode;
  document.body.classList.add("auth-mode");
  renderAuthCard();
}

function hideAuthOverlay(){
  document.body.classList.remove("auth-mode");
}

function showAuthError(msg){
  const el = $("#authError");
  if(el){ el.textContent = msg; el.style.display = "block"; }
}

function renderAuthCard(){
  const card = $("#authCard");
  const isRegister = authMode === "register";

  card.innerHTML = `
    <div class="auth-brand">
      <svg width="28" height="28" viewBox="0 0 32 32" fill="none">
        <circle cx="16" cy="16" r="16" fill="#1ED760"/>
        <path d="M9 12.5c4.5-1.4 9.6-1.1 13.4 1" stroke="#062B14" stroke-width="1.8" stroke-linecap="round"/>
        <path d="M9.5 16.3c3.8-1.1 8.1-.9 11.3.9" stroke="#062B14" stroke-width="1.6" stroke-linecap="round"/>
        <path d="M10 20c3-.9 6.4-.7 8.9.7" stroke="#062B14" stroke-width="1.4" stroke-linecap="round"/>
      </svg>
      <span>MusicPlayer</span>
    </div>
    <div class="auth-title">${isRegister ? "Create your account" : "Log in to MusicPlayer"}</div>

    <div class="auth-method-toggle">
      <button type="button" class="auth-method-btn ${authMethod==='email' ? 'active':''}" data-method="email">Email</button>
      <button type="button" class="auth-method-btn ${authMethod==='phone' ? 'active':''}" data-method="phone">Phone number</button>
    </div>

    <form id="authForm" novalidate>
      ${isRegister ? `
      <label class="auth-label">What should we call you?
        <input type="text" id="authName" placeholder="Your name" autocomplete="name">
      </label>` : ``}

      <label class="auth-label">${authMethod === 'email' ? 'Email address' : 'Phone number'}
        <input type="${authMethod==='email' ? 'email' : 'tel'}" id="authIdentifier"
          placeholder="${authMethod==='email' ? 'you@example.com' : '+1 555 123 4567'}"
          autocomplete="${authMethod==='email' ? 'email' : 'tel'}">
      </label>

      <label class="auth-label">Password
        <input type="password" id="authPassword" placeholder="${isRegister ? 'Create a password' : 'Your password'}" autocomplete="${isRegister ? 'new-password' : 'current-password'}">
      </label>

      ${isRegister ? `
      <label class="auth-label">Confirm password
        <input type="password" id="authConfirm" placeholder="Confirm your password" autocomplete="new-password">
      </label>` : ``}

      <div class="auth-error" id="authError" style="display:none;"></div>

      <button type="submit" class="auth-submit">${isRegister ? "Create account" : "Log in"}</button>
    </form>

    <div class="auth-switch">
      ${isRegister
        ? `Already have an account? <a id="authSwitchLink">Log in</a>`
        : `New to MusicPlayer? <a id="authSwitchLink">Sign up</a>`}
    </div>
  `;

  card.querySelectorAll(".auth-method-btn").forEach(btn => {
    btn.onclick = () => { authMethod = btn.dataset.method; renderAuthCard(); };
  });

  $("#authSwitchLink").onclick = () => {
    authMode = isRegister ? "login" : "register";
    renderAuthCard();
  };

  $("#authForm").onsubmit = (e) => {
    e.preventDefault();
    if(isRegister) handleRegister();
    else handleLogin();
  };
}

function handleRegister(){
  const name = $("#authName").value.trim();
  const identifier = $("#authIdentifier").value.trim();
  const password = $("#authPassword").value;
  const confirm = $("#authConfirm").value;

  if(!name){ showAuthError("Please tell us what to call you."); return; }
  if(authMethod === "email" && !EMAIL_RE.test(identifier)){ showAuthError("Enter a valid email address."); return; }
  if(authMethod === "phone" && !PHONE_RE.test(identifier)){ showAuthError("Enter a valid phone number, digits only."); return; }
  if(password.length < 4){ showAuthError("Password must be at least 4 characters."); return; }
  if(password !== confirm){ showAuthError("Passwords do not match."); return; }

  const users = getUsers();
  if(users.some(u => u.identifier.toLowerCase() === identifier.toLowerCase())){
    showAuthError(`An account with that ${authMethod === 'email' ? 'email' : 'phone number'} already exists — try logging in instead.`);
    return;
  }

  const user = { id: "u-" + Date.now(), name, method: authMethod, identifier, password };
  users.push(user);
  saveUsers(users);
  setSession(user.id);
  onAuthenticated(user);
  toast(`Welcome, ${name}!`);
}

function handleLogin(){
  const identifier = $("#authIdentifier").value.trim();
  const password = $("#authPassword").value;

  const users = getUsers();
  const user = users.find(u => u.identifier.toLowerCase() === identifier.toLowerCase() && u.password === password);
  if(!user){ showAuthError("We couldn't find an account matching those details."); return; }

  setSession(user.id);
  onAuthenticated(user);
  toast(`Welcome back, ${user.name}!`);
}

function onAuthenticated(user){
  // load this account's saved liked songs + playlists
  const data = loadUserData(user.id);
  state.liked = new Set(data.liked);
  state.userPlaylists = data.userPlaylists;

  hideAuthOverlay();
  renderSidebarAccount(user);
  navigate({ type: "home" }, { replace: true });
}

function renderSidebarAccount(user){
  $("#accountAvatar").textContent = user.name.trim()[0].toUpperCase();
  $("#accountName").textContent = user.name;
}

function handleLogout(){
  // stop playback and wipe the in-memory session back to a clean slate
  audio.pause();
  state.isPlaying = false;
  state.queue = TRACKS.map(t => t.id);
  state.currentIndex = -1;
  state.liked = new Set();
  state.userPlaylists = [];
  state.history = [{ type: "home" }];
  state.historyIndex = 0;
  state.view = { type: "home" };
  document.querySelector(".app").classList.remove("queue-open");

  clearSession();
  toast("Logged out");
  bootAuth();
}

/** Runs once on page load: decide whether to show register, show login,
 *  or skip straight into the app because a session is already active. */
function bootAuth(){
  const users = getUsers();
  const session = getSession();

  if(session && users.some(u => u.id === session.userId)){
    hideAuthOverlay();
    renderSidebarAccount(currentUser());
  } else {
    clearSession();
    // First-ever visitor (no accounts yet) lands on the register form;
    // anyone else who isn't logged in lands on the sign-in form.
    showAuthOverlay(users.length ? "login" : "register");
  }
}

$("#logoutBtn").onclick = handleLogout;

/* ============================= SIDEBAR ============================= */

function renderSidebar(){
  playlistListEl.innerHTML = "";

  const liked = document.createElement("li");
  liked.className = "playlist-item" + (state.view.type==="liked" ? " active":"");
  liked.innerHTML = `
    <div class="pl-thumb" style="background:linear-gradient(135deg,#450af5,#c4efd9)">&#9829;</div>
    <div class="pl-info">
      <span class="pl-name">Liked Songs</span>
      <span class="pl-sub">${state.liked.size} songs</span>
    </div>`;
  liked.onclick = () => navigate({ type:"liked" });
  playlistListEl.appendChild(liked);

  allPlaylists().forEach(pl => {
    const li = document.createElement("li");
    li.className = "playlist-item" + (state.view.type==="playlist" && state.view.id===pl.id ? " active":"");
    li.innerHTML = `
      <div class="pl-thumb" style="background:${pl.color || '#535353'}">${pl.name[0]}</div>
      <div class="pl-info">
        <span class="pl-name">${pl.name}</span>
        <span class="pl-sub">Playlist &middot; ${pl.trackIds.length} songs</span>
      </div>`;
    li.onclick = () => navigate({ type:"playlist", id: pl.id });
    playlistListEl.appendChild(li);
  });
}

/* ============================= NAVIGATION ============================= */

function navigate(view, opts){
  opts = opts || {};
  state.view = view;
  if(!opts.replace){
    state.history = state.history.slice(0, state.historyIndex+1);
    state.history.push(view);
    state.historyIndex = state.history.length - 1;
  }
  renderView();
  renderSidebar();
  updateNavButtons();
}

function updateNavButtons(){
  $("#backBtn").style.opacity = state.historyIndex > 0 ? 1 : .4;
  $("#fwdBtn").style.opacity = state.historyIndex < state.history.length-1 ? 1 : .4;
}

$("#backBtn").onclick = () => {
  if(state.historyIndex > 0){
    state.historyIndex--;
    state.view = state.history[state.historyIndex];
    renderView(); renderSidebar(); updateNavButtons();
  }
};
$("#fwdBtn").onclick = () => {
  if(state.historyIndex < state.history.length-1){
    state.historyIndex++;
    state.view = state.history[state.historyIndex];
    renderView(); renderSidebar(); updateNavButtons();
  }
};

document.querySelectorAll(".nav-item").forEach(btn=>{
  btn.onclick = () => {
    document.querySelectorAll(".nav-item").forEach(b=>b.classList.remove("active"));
    btn.classList.add("active");
    const v = btn.dataset.view;
    if(v === "search"){ navigate({type:"search", query:""}); $("#searchInput").focus(); }
    else navigate({type:"home"});
  };
});

$("#searchBar").addEventListener("click", ()=> $("#searchInput").focus());
$("#searchInput").addEventListener("input", (e)=>{
  navigate({ type:"search", query: e.target.value }, { replace: state.view.type==="search" });
  document.querySelectorAll(".nav-item").forEach(b=>b.classList.remove("active"));
  document.querySelector('[data-view="search"]').classList.add("active");
});

$("#createPlaylistBtn").onclick = () => {
  const n = state.userPlaylists.length + 1;
  const pl = { id:"up-"+Date.now(), name:"My Playlist #"+n, desc:"Your custom playlist", color: randColor(), trackIds:[] };
  state.userPlaylists.push(pl);
  saveUserData();
  renderSidebar();
  navigate({ type:"playlist", id: pl.id });
  toast("Playlist created");
};

function randColor(){
  const c = ["#e0784f","#4f7de0","#a24fe0","#e04f8f","#4fe0a0","#e0c14f","#4fd3e0"];
  return c[Math.floor(Math.random()*c.length)];
}

/* ============================= VIEW RENDERING ============================= */

function renderView(){
  const v = state.view;
  if(v.type === "home") renderHome();
  else if(v.type === "playlist") renderPlaylistView(v.id);
  else if(v.type === "liked") renderLikedView();
  else if(v.type === "search") renderSearchView(v.query || "");
  contentEl.scrollTop = 0;
}

function greeting(){
  const h = new Date().getHours();
  if(h < 12) return "Good morning";
  if(h < 18) return "Good afternoon";
  return "Good evening";
}

function renderHome(){
  const quick = allPlaylists().slice(0,6);
  const user = currentUser();
  const firstName = user ? user.name.trim().split(" ")[0] : "";
  contentEl.innerHTML = `
    <div class="greeting">${greeting()}${firstName ? ", " + firstName : ""}</div>
    <div class="quick-grid">
      ${quick.map(pl => `
        <div class="quick-card" data-play-playlist="${pl.id}">
          <img src="${pl.trackIds.length ? byIds(pl.trackIds)[0].cover : cover(pl.id)}">
          <span>${pl.name}</span>
          <div class="qc-play">${svgPlayMini()}</div>
        </div>`).join("")}
    </div>

    <div class="section-title">Made for you</div>
    <div class="card-grid">
      ${allPlaylists().map(pl => cardHtml(pl.id, pl.name, pl.desc, pl.trackIds.length ? byIds(pl.trackIds)[0].cover : cover(pl.id))).join("")}
    </div>

    <div class="section-title">Popular albums</div>
    <div class="card-grid">
      ${uniqueAlbums().map(a => cardHtml("album:"+a.album, a.album, a.artist, a.cover)).join("")}
    </div>
  `;
  attachQuickCardHandlers();
  attachCardHandlers();
}

function uniqueAlbums(){
  const seen = new Map();
  TRACKS.forEach(t => { if(!seen.has(t.album)) seen.set(t.album, t); });
  return [...seen.values()];
}

function cardHtml(id, title, sub, img){
  return `
    <div class="card" data-card-id="${id}">
      <div class="cover-wrap">
        <img src="${img}">
        <div class="card-play">${svgPlayMini()}</div>
      </div>
      <div class="card-title">${title}</div>
      <div class="card-sub">${sub}</div>
    </div>`;
}

function svgPlayMini(){
  return `<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M7 5l12 7-12 7V5z"/></svg>`;
}

function attachQuickCardHandlers(){
  document.querySelectorAll("[data-play-playlist]").forEach(el=>{
    el.onclick = () => {
      const pl = allPlaylists().find(p=>p.id===el.dataset.playPlaylist);
      if(pl && pl.trackIds.length) playQueue(pl.trackIds, 0);
      else toast("This playlist is empty");
    };
  });
}

function attachCardHandlers(){
  document.querySelectorAll(".card").forEach(el=>{
    const id = el.dataset.cardId;
    el.onclick = (e) => {
      if(id.startsWith("album:")){
        const album = id.slice(6);
        navigate({ type:"album", album });
      } else {
        navigate({ type:"playlist", id });
      }
    };
    const playBtn = el.querySelector(".card-play");
    if(playBtn){
      playBtn.onclick = (e) => {
        e.stopPropagation();
        if(id.startsWith("album:")){
          const album = id.slice(6);
          const ids = TRACKS.filter(t=>t.album===album).map(t=>t.id);
          playQueue(ids, 0);
        } else {
          const pl = allPlaylists().find(p=>p.id===id);
          if(pl && pl.trackIds.length) playQueue(pl.trackIds, 0);
          else toast("This playlist is empty");
        }
      };
    }
  });
}

function renderPlaylistView(id){
  const pl = allPlaylists().find(p=>p.id===id);
  if(!pl){ renderHome(); return; }
  const tracks = byIds(pl.trackIds);
  contentEl.innerHTML = `
    <div class="playlist-header" style="display:flex;gap:24px;align-items:flex-end;padding:40px 0 24px;">
      <div style="width:190px;height:190px;border-radius:8px;background:${pl.color || '#535353'};display:flex;align-items:center;justify-content:center;font-size:64px;font-weight:800;box-shadow:0 20px 40px rgba(0,0,0,.5);flex-shrink:0;">${pl.name[0]}</div>
      <div>
        <div style="font-size:13px;font-weight:700;">Playlist</div>
        <h1 style="font-size:48px;font-weight:900;letter-spacing:-1px;margin:8px 0;">${pl.name}</h1>
        <div style="color:var(--text-dim);font-size:14px;">${pl.desc || ""} &middot; ${tracks.length} songs</div>
      </div>
    </div>
    <div style="display:flex;align-items:center;gap:24px;padding:8px 0 20px;">
      <button class="play-btn" id="playAllBtn" style="width:56px;height:56px;">${svgPlayBig()}</button>
    </div>
    ${tracks.length ? trackTableHtml(pl.trackIds) : emptyStateHtml("This playlist is empty", "Search for songs to add.")}
  `;
  $("#playAllBtn") && ($("#playAllBtn").onclick = () => playQueue(pl.trackIds, 0));
  attachTrackRowHandlers(pl.trackIds);
}

function renderLikedView(){
  const ids = [...state.liked];
  contentEl.innerHTML = `
    <div class="playlist-header" style="display:flex;gap:24px;align-items:flex-end;padding:40px 0 24px;">
      <div style="width:190px;height:190px;border-radius:8px;background:linear-gradient(135deg,#450af5,#c4efd9);display:flex;align-items:center;justify-content:center;font-size:64px;box-shadow:0 20px 40px rgba(0,0,0,.5);flex-shrink:0;">&#9829;</div>
      <div>
        <div style="font-size:13px;font-weight:700;">Playlist</div>
        <h1 style="font-size:48px;font-weight:900;letter-spacing:-1px;margin:8px 0;">Liked Songs</h1>
        <div style="color:var(--text-dim);font-size:14px;">${ids.length} songs</div>
      </div>
    </div>
    <div style="display:flex;align-items:center;gap:24px;padding:8px 0 20px;">
      <button class="play-btn" id="playAllBtn" style="width:56px;height:56px;">${svgPlayBig()}</button>
    </div>
    ${ids.length ? trackTableHtml(ids) : emptyStateHtml("Songs you like will appear here", "Tap the heart icon on any song to save it.")}
  `;
  $("#playAllBtn") && ($("#playAllBtn").onclick = () => playQueue(ids, 0));
  attachTrackRowHandlers(ids);
}

function renderSearchView(query){
  const q = query.trim().toLowerCase();
  const results = q ? TRACKS.filter(t =>
    t.title.toLowerCase().includes(q) ||
    t.artist.toLowerCase().includes(q) ||
    t.album.toLowerCase().includes(q)
  ) : [];
  contentEl.innerHTML = `
    <div class="section-title" style="margin-top:24px;">${q ? `Results for "${escapeHtml(query)}"` : "Browse all"}</div>
    ${!q ? `<div class="card-grid">${uniqueAlbums().map(a=>cardHtml("album:"+a.album,a.album,a.artist,a.cover)).join("")}</div>` :
      (results.length ? trackTableHtml(results.map(t=>t.id)) : emptyStateHtml("No results found", `Try searching for something else.`))}
  `;
  if(q) attachTrackRowHandlers(results.map(t=>t.id));
  else attachCardHandlers();
}

function escapeHtml(s){
  return s.replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}

function emptyStateHtml(title, sub){
  return `<div class="empty-state"><h3>${title}</h3><p>${sub}</p></div>`;
}

function svgPlayBig(){
  return `<svg viewBox="0 0 24 24" width="22" height="22" fill="#000"><path d="M7 5l12 7-12 7V5z"/></svg>`;
}

/* ============================= ALBUM VIEW ============================= */

function renderAlbumView(albumName){
  const tracks = TRACKS.filter(t=>t.album===albumName);
  if(!tracks.length){ renderHome(); return; }
  const artist = tracks[0].artist;
  const ids = tracks.map(t=>t.id);
  contentEl.innerHTML = `
    <div class="playlist-header" style="display:flex;gap:24px;align-items:flex-end;padding:40px 0 24px;">
      <img src="${tracks[0].cover}" style="width:190px;height:190px;border-radius:8px;object-fit:cover;box-shadow:0 20px 40px rgba(0,0,0,.5);flex-shrink:0;">
      <div>
        <div style="font-size:13px;font-weight:700;">Album</div>
        <h1 style="font-size:48px;font-weight:900;letter-spacing:-1px;margin:8px 0;">${albumName}</h1>
        <div style="color:var(--text-dim);font-size:14px;">${artist} &middot; ${tracks.length} songs</div>
      </div>
    </div>
    <div style="display:flex;align-items:center;gap:24px;padding:8px 0 20px;">
      <button class="play-btn" id="playAllBtn" style="width:56px;height:56px;">${svgPlayBig()}</button>
    </div>
    ${trackTableHtml(ids)}
  `;
  $("#playAllBtn").onclick = () => playQueue(ids, 0);
  attachTrackRowHandlers(ids);
}

// patch renderView to include album
const _origRenderView = renderView;
renderView = function(){
  if(state.view.type === "album") { renderAlbumView(state.view.album); contentEl.scrollTop = 0; return; }
  _origRenderView();
};

/* ============================= TRACK TABLE ============================= */

function trackTableHtml(ids){
  return `
    <table class="track-table">
      <thead>
        <tr><th>#</th><th>Title</th><th>Album</th><th style="text-align:right;padding-right:24px;">Duration</th></tr>
      </thead>
      <tbody>
        ${ids.map((id, i) => {
          const t = TRACKS.find(x=>x.id===id);
          if(!t) return "";
          const isPlaying = state.queue[state.currentIndex] === id && state.isPlaying;
          const isCurrent = state.queue[state.currentIndex] === id;
          const liked = state.liked.has(id);
          return `
          <tr class="track-row ${isCurrent ? 'playing':''}" data-track-id="${id}" data-index="${i}">
            <td>
              <span class="track-idx">
                <span class="track-idx-num">${i+1}</span>
                <span class="track-play-icon">${isPlaying ? svgEqIcon() : svgPlayMini()}</span>
              </span>
            </td>
            <td>
              <div class="track-name-cell">
                <img src="${t.cover}">
                <div class="track-name-col">
                  <span class="track-title">${t.title}</span>
                  <span class="track-artist">${t.artist}</span>
                </div>
              </div>
            </td>
            <td>${t.album}</td>
            <td style="text-align:right;padding-right:8px;">
              <span class="track-heart ${liked ? 'liked':''}" data-like-id="${id}">${svgHeart()}</span>
              <span style="display:inline-block;width:44px;">${t.duration ? fmtTime(t.duration) : "--:--"}</span>
            </td>
          </tr>`;
        }).join("")}
      </tbody>
    </table>
  `;
}

function svgHeart(){
  return `<svg viewBox="0 0 24 24"><path d="M12 21s-7.5-4.6-10-9.1C.6 8.5 2 4.8 5.6 4c2.1-.5 4.3.4 6.4 2.9C14.1 4.4 16.3 3.5 18.4 4c3.6.8 5 4.5 3.6 7.9C19.5 16.4 12 21 12 21z" fill="${'currentColor'}" fill-opacity="0" stroke="currentColor" stroke-width="1.6"/></svg>`;
}

function svgEqIcon(){
  return `<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor"><rect x="4" y="10" width="3" height="8"><animate attributeName="height" values="8;16;4;8" dur="1s" repeatCount="indefinite"/></rect><rect x="10.5" y="6" width="3" height="14"><animate attributeName="height" values="14;5;16;14" dur="1.2s" repeatCount="indefinite"/></rect><rect x="17" y="10" width="3" height="8"><animate attributeName="height" values="6;16;8;6" dur="0.9s" repeatCount="indefinite"/></rect></svg>`;
}

function attachTrackRowHandlers(ids){
  document.querySelectorAll(".track-row").forEach(row => {
    const id = row.dataset.trackId;
    row.addEventListener("click", (e) => {
      if(e.target.closest("[data-like-id]")) return;
      const idx = ids.indexOf(id);
      playQueue(ids, idx);
    });
  });
  document.querySelectorAll("[data-like-id]").forEach(el => {
    el.addEventListener("click", (e) => {
      e.stopPropagation();
      toggleLike(el.dataset.likeId);
    });
  });
}

function toggleLike(id){
  if(state.liked.has(id)){
    state.liked.delete(id);
    toast("Removed from Liked Songs");
  } else {
    state.liked.add(id);
    toast("Added to Liked Songs");
  }
  saveUserData();
  renderSidebar();
  renderView();
  updatePlayerLikeButton();
}

/* ============================= PLAYBACK ENGINE ============================= */

function playQueue(ids, startIndex){
  state.queue = [...ids];
  state.currentIndex = startIndex;
  state.playedHistory = [];
  loadAndPlay();
}

function loadAndPlay(){
  const id = state.queue[state.currentIndex];
  const track = TRACKS.find(t=>t.id===id);
  if(!track) return;
  if(audio.src !== track.src){
    audio.src = track.src;
  }
  audio.currentTime = 0;
  audio.play().then(()=>{
    state.isPlaying = true;
    updatePlayPauseIcon();
  }).catch(()=>{ /* autoplay might be blocked until user gesture, ignore */ });
  updatePlayerBar(track);
  renderView();
  renderQueuePanel();
}

function updatePlayerBar(track){
  $("#pbCover").src = track.cover;
  $("#pbTitle").textContent = track.title;
  $("#pbArtist").textContent = track.artist;
  updatePlayerLikeButton();
}

function updatePlayerLikeButton(){
  const id = state.queue[state.currentIndex];
  const btn = $("#likeBtn");
  if(id && state.liked.has(id)) btn.classList.add("liked");
  else btn.classList.remove("liked");
}

function togglePlayPause(){
  if(state.currentIndex === -1){
    if(state.queue.length) playQueue(state.queue, 0);
    return;
  }
  if(audio.paused){
    audio.play();
    state.isPlaying = true;
  } else {
    audio.pause();
    state.isPlaying = false;
  }
  updatePlayPauseIcon();
}

function updatePlayPauseIcon(){
  $("#playIcon").style.display = state.isPlaying ? "none" : "block";
  $("#pauseIcon").style.display = state.isPlaying ? "block" : "none";
  document.querySelectorAll(".track-row").forEach(row=>{
    const isCur = state.queue[state.currentIndex] === row.dataset.trackId;
    row.classList.toggle("playing", !!isCur);
    const icon = row.querySelector(".track-play-icon");
    if(icon) icon.innerHTML = (isCur && state.isPlaying) ? svgEqIcon() : svgPlayMini();
  });
}

function nextTrack(userInitiated){
  if(!state.queue.length) return;
  if(state.repeatMode === 2 && !userInitiated){
    audio.currentTime = 0; audio.play(); return;
  }
  if(state.isShuffle){
    state.playedHistory.push(state.currentIndex);
    let idx;
    if(state.queue.length === 1) idx = 0;
    else {
      do { idx = Math.floor(Math.random()*state.queue.length); } while(idx === state.currentIndex);
    }
    state.currentIndex = idx;
  } else {
    if(state.currentIndex < state.queue.length - 1){
      state.currentIndex++;
    } else if(state.repeatMode === 1){
      state.currentIndex = 0;
    } else {
      state.isPlaying = false;
      updatePlayPauseIcon();
      return;
    }
  }
  loadAndPlay();
}

function prevTrack(){
  if(!state.queue.length) return;
  if(audio.currentTime > 3){
    audio.currentTime = 0;
    return;
  }
  if(state.isShuffle && state.playedHistory.length){
    state.currentIndex = state.playedHistory.pop();
  } else if(state.currentIndex > 0){
    state.currentIndex--;
  } else {
    audio.currentTime = 0;
    return;
  }
  loadAndPlay();
}

$("#playBtn").onclick = togglePlayPause;
$("#nextBtn").onclick = () => nextTrack(true);
$("#prevBtn").onclick = prevTrack;

$("#shuffleBtn").onclick = () => {
  state.isShuffle = !state.isShuffle;
  $("#shuffleBtn").classList.toggle("active-toggle", state.isShuffle);
  toast(state.isShuffle ? "Shuffle on" : "Shuffle off");
};

$("#repeatBtn").onclick = () => {
  state.repeatMode = (state.repeatMode + 1) % 3;
  const btn = $("#repeatBtn");
  btn.classList.toggle("active-toggle", state.repeatMode !== 0);
  $("#repeatOneDot").style.display = state.repeatMode === 2 ? "block" : "none";
  toast(["Repeat off","Repeat all","Repeat one"][state.repeatMode]);
};

$("#likeBtn").onclick = () => {
  const id = state.queue[state.currentIndex];
  if(id) toggleLike(id);
};

/* ============================= SEEK BAR ============================= */

let seeking = false;
const seekBar = $("#seekBar");

function setSeekVisual(ratio){
  $("#seekFill").style.width = (ratio*100)+"%";
  $("#seekHandle").style.left = (ratio*100)+"%";
}

function ratioFromEvent(e, el){
  const rect = el.getBoundingClientRect();
  const x = (e.touches ? e.touches[0].clientX : e.clientX) - rect.left;
  return Math.min(1, Math.max(0, x / rect.width));
}

seekBar.addEventListener("pointerdown", (e) => {
  seeking = true;
  setSeekVisual(ratioFromEvent(e, seekBar));
  seekBar.setPointerCapture(e.pointerId);
});
seekBar.addEventListener("pointermove", (e) => {
  if(!seeking) return;
  setSeekVisual(ratioFromEvent(e, seekBar));
});
seekBar.addEventListener("pointerup", (e) => {
  if(!seeking) return;
  seeking = false;
  const ratio = ratioFromEvent(e, seekBar);
  if(audio.duration) audio.currentTime = ratio * audio.duration;
});

audio.addEventListener("timeupdate", () => {
  if(seeking) return;
  const ratio = audio.duration ? audio.currentTime / audio.duration : 0;
  setSeekVisual(ratio);
  $("#curTime").textContent = fmtTime(audio.currentTime);
});

audio.addEventListener("loadedmetadata", () => {
  $("#durTime").textContent = fmtTime(audio.duration);
  const id = state.queue[state.currentIndex];
  const t = TRACKS.find(x=>x.id===id);
  if(t) t.duration = audio.duration;
});

audio.addEventListener("ended", () => nextTrack(false));

audio.addEventListener("play", () => { state.isPlaying = true; updatePlayPauseIcon(); });
audio.addEventListener("pause", () => { state.isPlaying = false; updatePlayPauseIcon(); });

/* ============================= VOLUME BAR ============================= */

let volSeeking = false;
const volBar = $("#volBar");

function setVolVisual(ratio){
  $("#volFill").style.width = (ratio*100)+"%";
  $("#volHandle").style.left = (ratio*100)+"%";
}

function applyVolume(ratio){
  state.volume = ratio;
  audio.volume = ratio;
  state.isMuted = ratio === 0;
  $("#volIcon").style.display = state.isMuted ? "none" : "block";
  $("#muteIcon").style.display = state.isMuted ? "block" : "none";
  setVolVisual(ratio);
}

volBar.addEventListener("pointerdown", (e) => {
  volSeeking = true;
  applyVolume(ratioFromEvent(e, volBar));
  volBar.setPointerCapture(e.pointerId);
});
volBar.addEventListener("pointermove", (e) => {
  if(!volSeeking) return;
  applyVolume(ratioFromEvent(e, volBar));
});
volBar.addEventListener("pointerup", () => { volSeeking = false; });

$("#muteBtn").onclick = () => {
  if(state.isMuted){
    applyVolume(state._prevVolume || 0.8);
  } else {
    state._prevVolume = state.volume;
    applyVolume(0);
  }
};

/* ============================= QUEUE PANEL ============================= */

$("#queueBtn").onclick = () => {
  document.querySelector(".app").classList.toggle("queue-open");
  renderQueuePanel();
};
$("#closeQueueBtn").onclick = () => document.querySelector(".app").classList.remove("queue-open");

function renderQueuePanel(){
  const curId = state.queue[state.currentIndex];
  const curTrack = TRACKS.find(t=>t.id===curId);
  $("#nowPlayingQueueItem").innerHTML = curTrack ? `
    <img src="${curTrack.cover}">
    <div class="q-info"><span class="q-title">${curTrack.title}</span><span class="q-artist">${curTrack.artist}</span></div>
  ` : `<div class="q-info"><span class="q-title">Nothing playing</span></div>`;

  const upcoming = state.queue.slice(state.currentIndex+1, state.currentIndex+21);
  const list = $("#queueList");
  list.innerHTML = upcoming.map((id, i) => {
    const t = TRACKS.find(x=>x.id===id);
    if(!t) return "";
    return `<li class="queue-item" data-jump="${state.currentIndex+1+i}">
      <img src="${t.cover}">
      <div class="q-info"><span class="q-title">${t.title}</span><span class="q-artist">${t.artist}</span></div>
    </li>`;
  }).join("");
  list.querySelectorAll("[data-jump]").forEach(el => {
    el.onclick = () => {
      state.currentIndex = parseInt(el.dataset.jump, 10);
      loadAndPlay();
    };
  });
}

/* ============================= THEME TOGGLE ============================= */

$("#shuffleTopBtn").onclick = () => {
  document.body.classList.toggle("light");
  toast(document.body.classList.contains("light") ? "Light mode" : "Dark mode");
};

/* ============================= KEYBOARD SHORTCUTS ============================= */

document.addEventListener("keydown", (e) => {
  if(e.target.tagName === "INPUT") return;
  if(e.code === "Space"){ e.preventDefault(); togglePlayPause(); }
  else if(e.code === "ArrowRight" && e.shiftKey){ nextTrack(true); }
  else if(e.code === "ArrowLeft" && e.shiftKey){ prevTrack(); }
});

/* ============================= INIT ============================= */

function init(){
  applyVolume(state.volume);
  bootAuth();
  renderSidebar();
  renderView();
  updateNavButtons();
}

init();
