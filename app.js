(function(){
"use strict";

/* ================================================================
   CONSTANTS
   ================================================================ */
var LS_KEYS = {
  users:"ctu_users", offerings:"ctu_offerings", programs:"ctu_programs",
  enrollments:"ctu_enrollments", settings:"ctu_settings", session:"ctu_session", seeded:"ctu_seeded_v1"
};
var FIRESTORE_PROJECT = "rinta-ec7c5";
var ENROLLMENT_SETTINGS_PATH = "publicSettings/enrollment";
var cloudSettings = null;
var DAY_POOL = ["MWF","TTH","MW","TH","S","MWF","TTH"];
var TIME_POOL = ["07:00-08:00","08:00-09:30","09:30-11:00","11:00-12:00","13:00-14:30","14:30-16:00","16:00-17:30"];
var ROOM_POOL = ["ICT-101","ICT-204","ICT-305","ENGR-201","ENGR-310","LH-1","LH-2","Bldg A-105","Bldg B-210","GYM Hall","AVR-1","COMLAB-3"];
var FACULTY_POOL = ["Engr. R. Villaflor","Prof. M. Abellana","Dr. J. Cabahug","Engr. L. Piquero","Prof. D. Ocampo","Dr. S. Lumapas","Engr. A. Tabada","Prof. K. Bacalso","Dr. N. Espina","Engr. F. Quisumbing"];

/* ================================================================
   PERSISTENCE HELPERS
   ================================================================ */
function lsGet(key, fallback){
  try{
    var raw = localStorage.getItem(key);
    if(raw === null) return fallback;
    return JSON.parse(raw);
  }catch(e){ return fallback; }
}
function lsSet(key, val){
  try{ localStorage.setItem(key, JSON.stringify(val)); }catch(e){ console.error("Storage error", e); }
}
function uid(prefix){
  return (prefix||"id") + "_" + Date.now().toString(36) + Math.random().toString(36).slice(2,8);
}
function pick(arr){ return arr[Math.floor(Math.random()*arr.length)]; }
function todayISO(){ return new Date().toISOString().slice(0,10); }
function fmtDateTime(iso){
  if(!iso) return "—";
  var d = new Date(iso);
  return d.toLocaleDateString("en-PH",{year:"numeric",month:"short",day:"numeric"}) + " " + d.toLocaleTimeString("en-PH",{hour:"2-digit",minute:"2-digit"});
}
function fmtDate(iso){
  if(!iso) return "—";
  var d = new Date(iso);
  return d.toLocaleDateString("en-PH",{year:"numeric",month:"short",day:"numeric"});
}
function escapeHtml(s){
  if(s===undefined||s===null) return "";
  return String(s).replace(/[&<>"']/g, function(c){
    return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];
  });
}
function initials(name){
  if(!name) return "?";
  var parts = name.trim().split(/\s+/);
  var a = parts[0] ? parts[0][0] : "";
  var b = parts.length>1 ? parts[parts.length-1][0] : "";
  return (a+b).toUpperCase();
}

/* ================================================================
   SEED DATA
   ================================================================ */
var PROGRAM_DEFS = [
  {code:"BSIT", name:"BS Information Technology", dept:"College of Computer Studies", major:"ITE"},
  {code:"BSCPE", name:"BS Computer Engineering", dept:"College of Engineering", major:"CPE"},
  {code:"BSCE", name:"BS Civil Engineering", dept:"College of Engineering", major:"CE"},
  {code:"BSED-ENG", name:"BS Secondary Education — Major in English", dept:"College of Teacher Education", major:"ENG"},
  {code:"BSBA", name:"BS Business Administration — Major in Marketing Mgt.", dept:"College of Management, Business & Accountancy", major:"BA"}
];

var YEAR1_GENED_S1 = [
  ["GEC101","Understanding the Self",3],
  ["GEC102","Mathematics in the Modern World",3],
  ["GEC103","Purposive Communication",3],
  ["PE101","Physical Fitness (PATHFIT 1)",2],
  ["NSTP101","National Service Training Program 1",3]
];
var YEAR1_GENED_S2 = [
  ["GEC104","Art Appreciation",3],
  ["GEC105","Science, Technology and Society",3],
  ["GEC106","Ethics",3],
  ["PE102","Rhythmic Activities (PATHFIT 2)",2],
  ["NSTP102","National Service Training Program 2",3]
];

var MAJOR_YEAR1 = {
  BSIT:{s1:[["ITE101","Introduction to Computing",3],["ITE102","Computer Programming 1",3]],
        s2:[["ITE103","Computer Programming 2",3],["ITE104","Data Structures & Algorithms",3]]},
  BSCPE:{s1:[["CPE101","Engineering Drawing",2],["CPE102","Computer Programming 1",3]],
         s2:[["CPE103","Computer Programming 2",3],["CPE104","Electrical Circuits 1",3]]},
  BSCE:{s1:[["CE101","Engineering Drawing",2],["CE102","College & Solid Mensuration",3]],
        s2:[["CE103","Statics of Rigid Bodies",3],["CE104","Surveying Fundamentals",3]]},
  "BSED-ENG":{s1:[["ENG101","Study & Thinking Skills",3],["ENG102","Structure of English",3]],
              s2:[["ENG103","Introduction to Linguistics",3],["ENG104","Philippine Literature",3]]},
  BSBA:{s1:[["BA101","Principles of Management",3],["BA102","Business Mathematics",3]],
        s2:[["BA103","Principles of Marketing",3],["BA104","Business Statistics",3]]}
};

var MAJOR_YEAR2 = {
  BSIT:{s1:[["ITE201","Data Structures & Algorithms 2",3],["ITE202","Object-Oriented Programming",3],["ITE203","Discrete Mathematics",3]],
        s2:[["ITE204","Information Management",3],["ITE205","Web Systems & Technologies",3],["ITE206","Networking 1",3]]},
  BSCPE:{s1:[["CPE201","Electrical Circuits 2",3],["CPE202","Data Structures",3],["CPE203","Physics for Engineers",4]],
         s2:[["CPE204","Electronics 1",3],["CPE205","Logic Circuits & Design",3],["CPE206","Object-Oriented Programming",3]]},
  BSCE:{s1:[["CE201","Dynamics of Rigid Bodies",3],["CE202","Differential Equations",3],["CE203","Construction Materials & Testing",3]],
        s2:[["CE204","Mechanics of Deformable Bodies",3],["CE205","Fluid Mechanics",3],["CE206","Geotechnical Engineering 1",3]]},
  "BSED-ENG":{s1:[["ENG201","Survey of English & American Literature",3],["ENG202","Grammar & Composition",3],["ENG203","The Teaching Profession",3]],
              s2:[["ENG204","Phonology & Morphology",3],["ENG205","World Literature",3],["ENG206","Facilitating Learner-Centered Teaching",3]]},
  BSBA:{s1:[["BA201","Human Behavior in Organization",3],["BA202","Financial Accounting",3],["BA203","Business Law",3]],
        s2:[["BA204","Consumer Behavior",3],["BA205","Cost Accounting",3],["BA206","Marketing Research",3]]}
};

function buildGenericTerm(programCode, year, sem, count){
  var out = [];
  for(var i=1;i<=count;i++){
    out.push([programCode.replace("-","")+year+"0"+sem+i, "Major Track Course "+year+"."+sem+"."+i+" (Advanced Topics)", 3]);
  }
  return out;
}

function seedCurriculumForProgram(p){
  var rows = [];
  // Year 1
  YEAR1_GENED_S1.concat(MAJOR_YEAR1[p.code].s1).forEach(function(row){ rows.push(makeOffering(p.code,1,1,row)); });
  YEAR1_GENED_S2.concat(MAJOR_YEAR1[p.code].s2).forEach(function(row){ rows.push(makeOffering(p.code,1,2,row)); });
  // Year 2
  MAJOR_YEAR2[p.code].s1.forEach(function(row){ rows.push(makeOffering(p.code,2,1,row)); });
  MAJOR_YEAR2[p.code].s2.forEach(function(row){ rows.push(makeOffering(p.code,2,2,row)); });
  // Year 3 & 4 — generic placeholders (curriculum-in-progress)
  [3,4].forEach(function(yr){
    buildGenericTerm(p.code,yr,1,4).forEach(function(row){ rows.push(makeOffering(p.code,yr,1,row)); });
    buildGenericTerm(p.code,yr,2,4).forEach(function(row){ rows.push(makeOffering(p.code,yr,2,row)); });
  });
  return rows;
}

function makeOffering(programCode, year, sem, row){
  return {
    id: uid("off"),
    program: programCode,
    year: year,
    sem: sem,
    code: row[0],
    title: row[1],
    units: row[2],
    section: pick(["A","B","C"]),
    days: pick(DAY_POOL),
    time: pick(TIME_POOL),
    room: pick(ROOM_POOL),
    instructor: pick(FACULTY_POOL),
    slots: 35 + Math.floor(Math.random()*10),
    enrolledIds: []
  };
}

function seedAll(){
  var programs = PROGRAM_DEFS.map(function(p){ return {code:p.code, name:p.name, dept:p.dept, active:true}; });
  lsSet(LS_KEYS.programs, programs);

  var offerings = [];
  PROGRAM_DEFS.forEach(function(p){ offerings = offerings.concat(seedCurriculumForProgram(p)); });
  lsSet(LS_KEYS.offerings, offerings);

  var admin = {
    id: uid("usr"), role:"admin", username:"admin", password:"Admin@123",
    fullName:"System Registrar", email:"registrar@ctu.edu.ph", status:"active", createdAt:new Date().toISOString()
  };
  lsSet(LS_KEYS.users, [admin]);
  lsSet(LS_KEYS.enrollments, []);
  lsSet(LS_KEYS.settings, {schoolYear:"2026–2027", semester:1, enrollmentOpen:true, campus:"Main Campus"});
  lsSet(LS_KEYS.seeded, true);
}

if(!lsGet(LS_KEYS.seeded,false)){ seedAll(); }

/* ================================================================
   APP STATE
   ================================================================ */
var AppState = (function(){
  var instance;

  return Object.freeze({
    getInstance: function(){
      if(!instance){
        instance = {
          session: lsGet(LS_KEYS.session, null),
          route: "dashboard",
          routeParams: {},
          sidebarOpen: false,
          enrollDraft: null // {year, sem, chosen:[offeringId]}
        };
      }
      return instance;
    }
  });
})();

var S = AppState.getInstance();

function db(key){
  if(key==="settings" && cloudSettings) return {...cloudSettings};
  return lsGet(LS_KEYS[key], key==="settings"?{}:[]);
}
function saveDb(key, val){ lsSet(LS_KEYS[key], val); }

async function loadEnrollmentSettings(){
  var apiUrl = document.querySelector('meta[name="enrollment-settings-url"]')?.content;
  var url = apiUrl || ("https://firestore.googleapis.com/v1/projects/" + FIRESTORE_PROJECT +
    "/databases/(default)/documents/" + ENROLLMENT_SETTINGS_PATH);
  var response = await fetch(url, {cache:"no-store", signal:AbortSignal.timeout(5000)});
  if(!response.ok) throw new Error("Enrollment settings request returned HTTP " + response.status);

  var settingsDocument = await response.json();
  var fields = settingsDocument.fields || {};
  var schoolYear = fields.schoolYear?.stringValue;
  var campus = fields.campus?.stringValue;
  var semester = Number(fields.semester?.integerValue);
  var enrollmentOpen = fields.enrollmentOpen?.booleanValue;
  if(!schoolYear?.trim() || !campus?.trim() || ![1, 2, 3].includes(semester) ||
      typeof enrollmentOpen !== "boolean"){
    throw new Error("Invalid Firestore enrollment settings");
  }
  cloudSettings = {schoolYear, campus, semester, enrollmentOpen};
}

function currentUser(){
  if(!S.session) return null;
  var users = db("users");
  for(var i=0;i<users.length;i++){ if(users[i].id === S.session.userId) return users[i]; }
  return null;
}

/* ================================================================
   TOAST
   ================================================================ */
function toast(msg, type){
  var root = document.getElementById("toast-root");
  var el = document.createElement("div");
  el.className = "toast" + (type ? " "+type : "");
  el.innerHTML = escapeHtml(msg);
  root.appendChild(el);
  setTimeout(function(){
    el.style.transition = "opacity .25s"; el.style.opacity = "0";
    setTimeout(function(){ el.remove(); }, 250);
  }, 2600);
}

/* ================================================================
   MODAL
   ================================================================ */
function closeModal(){ document.getElementById("modal-root").innerHTML = ""; }
function openModal(html, opts){
  opts = opts || {};
  document.getElementById("modal-root").innerHTML =
    '<div class="modal-backdrop" onclick="if(event.target===this) App.closeModal()">' +
      '<div class="modal ' + (opts.wide?"wide":"") + '">' + html + '</div>' +
    '</div>';
}

/* ================================================================
   SEAL SVG (signature visual element)
   ================================================================ */
var sealCounter = 0;
function sealSVG(size, colorRing, colorCenter){
  sealCounter++;
  var pid = "sealpath"+sealCounter;
  size = size || 68;
  colorRing = colorRing || "#E4C765";
  colorCenter = colorCenter || "#fff";
  return '' +
  '<svg width="'+size+'" height="'+size+'" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
    '<defs><path id="'+pid+'" d="M 50,50 m -38,0 a 38,38 0 1,1 76,0 a 38,38 0 1,1 -76,0"/></defs>' +
    '<circle cx="50" cy="50" r="47" fill="none" stroke="'+colorRing+'" stroke-width="1.1" opacity="0.65"/>' +
    '<circle cx="50" cy="50" r="38" fill="none" stroke="'+colorRing+'" stroke-width="1.6"/>' +
    '<circle cx="50" cy="50" r="30" fill="none" stroke="'+colorRing+'" stroke-width="0.6" opacity="0.55"/>' +
    '<g class="seal-ring" style="color:'+colorRing+'"><text><textPath href="#'+pid+'" startOffset="2%">CEBU TECHNOLOGICAL UNIVERSITY • MAIN CAMPUS •</textPath></text></g>' +
    '<text x="50" y="47" text-anchor="middle" class="seal-center-text" font-size="19" fill="'+colorCenter+'">CTU</text>' +
    '<text x="50" y="60" text-anchor="middle" font-size="6.2" letter-spacing="1" fill="'+colorCenter+'" opacity="0.85" font-family="var(--font-body)">EST. 1901</text>' +
  '</svg>';
}

/* ================================================================
   NAV DEFINITIONS
   ================================================================ */
var STUDENT_NAV = [
  {sec:"Overview", items:[
    {r:"dashboard", ic:"◆", label:"Dashboard"}
  ]},
  {sec:"Enrollment", items:[
    {r:"enroll", ic:"✎", label:"Enroll This Term"},
    {r:"my-enrollment", ic:"⌘", label:"My Enrollment"}
  ]},
  {sec:"Account", items:[
    {r:"profile", ic:"●", label:"My Profile"}
  ]}
];
var ADMIN_NAV = [
  {sec:"Overview", items:[
    {r:"dashboard", ic:"◆", label:"Dashboard"},
    {r:"reports", ic:"▤", label:"Reports"}
  ]},
  {sec:"Registrar", items:[
    {r:"applications", ic:"✎", label:"Applications"},
    {r:"students", ic:"☺", label:"Students"}
  ]},
  {sec:"Academics", items:[
    {r:"programs", ic:"❖", label:"Programs & Curriculum"}
  ]},
  {sec:"System", items:[
    {r:"settings", ic:"⚙", label:"Term Settings"}
  ]}
];

/* ================================================================
   RENDER ROOT
   ================================================================ */
function render(){
  var app = document.getElementById("app");
  var u = currentUser();
  if(!u){
    app.innerHTML = renderAuth();
    return;
  }
  var nav = u.role === "admin" ? ADMIN_NAV : STUDENT_NAV;
  app.innerHTML = renderShell(u, nav);
  wireAfterRender();
}

function wireAfterRender(){
  // nothing global needed; inline handlers used throughout
}

/* ================================================================
   AUTH VIEWS
   ================================================================ */
var authMode = "login"; // login | register
var authError = "";

function renderAuth(){
  var settings = db("settings");
  var studentCount = db("users").filter(function(u){return u.role==="student";}).length;
  var progCount = db("programs").length;
  return '' +
  '<div class="auth-shell">' +
    '<div class="auth-visual">' +
      '<div class="brand-row">' + sealSVG(50,"#E4C765","#fff") +
        '<div class="brand-name">Republic of the Philippines<b>Cebu Technological University</b></div>' +
      '</div>' +
      '<div class="auth-hero">' +
        '<div class="eyebrow">Main Campus &middot; Cebu City</div>' +
        '<h1>Enrollment &amp; Registrar Services Portal</h1>' +
        '<p>Apply for enrollment, track your registration status, and view your Certificate of Registration online. Registrar staff manage applications, curriculum, and term settings from the same portal.</p>' +
        '<div class="auth-stats">' +
          '<div><b>'+progCount+'</b><span>Programs Offered</span></div>' +
          '<div><b>'+studentCount+'</b><span>Registered Students</span></div>' +
          '<div><b>'+escapeHtml(settings.schoolYear||"—")+'</b><span>School Year</span></div>' +
        '</div>' +
      '</div>' +
      '<div class="auth-foot">M.J. Cuenco Avenue corner R. Palma Street, Cebu City, Philippines 6000 &nbsp;&bull;&nbsp; Office of the University Registrar</div>' +
    '</div>' +
    '<div class="auth-form-wrap">' +
      '<div class="auth-card">' +
        '<div class="eyebrow">'+(authMode==="login"?"Portal Sign In":"New Student Application")+'</div>' +
        '<h2 style="font-size:24px;">'+(authMode==="login"?"Welcome back":"Create your account")+'</h2>' +
        '<p class="muted small">'+(authMode==="login"?"Sign in with your student or registrar account.":"Register to start your enrollment application.")+'</p>' +
        '<div class="auth-tabs">' +
          '<div class="auth-tab '+(authMode==="login"?"active":"")+'" onclick="App.setAuthMode(\'login\')">Sign In</div>' +
          '<div class="auth-tab '+(authMode==="register"?"active":"")+'" onclick="App.setAuthMode(\'register\')">Register</div>' +
        '</div>' +
        (authMode==="login" ? renderLoginForm() : renderRegisterForm()) +
        (authError ? '<div class="field" style="margin-top:10px;"><div class="badge" style="background:var(--danger-bg); color:var(--danger); border-color:transparent;">'+escapeHtml(authError)+'</div></div>' : '') +
        (authMode==="login" ? '<div class="demo-note"><b>Demo credentials</b><br>Admin/Registrar &mdash; username: <span class="mono">admin</span> &nbsp; password: <span class="mono">Admin@123</span><br>Or register a new student account via the Register tab.</div>' : '') +
      '</div>' +
    '</div>' +
  '</div>';
}

function renderLoginForm(){
  return '' +
  '<form onsubmit="App.doLogin(event)">' +
    '<div class="field"><label>Username</label><input type="text" id="li-username" placeholder="e.g. admin or your student username" required></div>' +
    '<div class="field"><label>Password</label><input type="password" id="li-password" placeholder="••••••••" required></div>' +
    '<button class="btn btn-primary btn-block" type="submit">Sign In</button>' +
  '</form>';
}

function renderRegisterForm(){
  var programs = db("programs");
  var progOpts = programs.map(function(p){ return '<option value="'+p.code+'">'+escapeHtml(p.code)+' — '+escapeHtml(p.name)+'</option>'; }).join("");
  return '' +
  '<form onsubmit="App.doRegister(event)">' +
    '<div class="field"><label>Full Name</label><input type="text" id="rg-name" placeholder="Juan D. Dela Cruz" required></div>' +
    '<div class="field"><label>Email Address</label><input type="email" id="rg-email" placeholder="you@example.com" required></div>' +
    '<div class="field"><label>Intended Program</label><select id="rg-program" required><option value="">Select a program…</option>'+progOpts+'</select></div>' +
    '<div class="row-2">' +
      '<div class="field"><label>Username</label><input type="text" id="rg-username" placeholder="Choose a username" required></div>' +
      '<div class="field"><label>Password</label><input type="password" id="rg-password" placeholder="Min. 6 characters" required minlength="6"></div>' +
    '</div>' +
    '<button class="btn btn-primary btn-block" type="submit">Create Account</button>' +
  '</form>';
}

/* ================================================================
   APP SHELL (post-login)
   ================================================================ */
function renderShell(u, nav){
  var settings = db("settings");
  var pageTitle = currentPageTitle();
  return '' +
  '<div class="app-shell">' +
    renderSidebar(u, nav) +
    '<div class="main-col">' +
      '<div class="mobile-topnav">' +
        '<button onclick="App.toggleSidebar()">☰ Menu</button>' +
        '<div style="font-weight:700;">CTU Enrollment Portal</div>' +
      '</div>' +
      '<div class="topbar">' +
        '<div><div class="path">'+ (u.role==="admin"?"Registrar Console":"Student Portal") +'</div><h2>'+pageTitle+'</h2></div>' +
        '<div class="term-chip '+(settings.enrollmentOpen?"":"closed")+'"><span class="dot"></span> AY '+escapeHtml(settings.schoolYear)+' &middot; Sem '+settings.semester+' &middot; Enrollment '+(settings.enrollmentOpen?"Open":"Closed")+'</div>' +
      '</div>' +
      '<div class="content">' + renderRoute(u) + '</div>' +
    '</div>' +
  '</div>';
}

function renderSidebar(u, nav){
  var html = '<div class="sidebar '+(S.sidebarOpen?"open":"")+'">';
  html += '<div class="sidebar-brand">' + sealSVG(38,"#E4C765","#fff") + '<div class="brand-txt"><b>CTU</b>Main Campus Portal</div></div>';
  html += '<div class="sidebar-nav">';
  nav.forEach(function(section){
    html += '<div class="nav-section-label">'+section.sec+'</div>';
    section.items.forEach(function(item){
      html += '<div class="nav-item '+(S.route===item.r?"active":"")+'" onclick="App.go(\''+item.r+'\')"><span class="ic">'+item.ic+'</span>'+item.label+'</div>';
    });
  });
  html += '</div>';
  html += '<div class="sidebar-foot">' +
    '<div class="user-chip"><div class="user-avatar">'+initials(u.fullName)+'</div><div class="user-meta"><b>'+escapeHtml(u.fullName)+'</b><span>'+u.role+'</span></div></div>' +
    '<button class="btn btn-ghost btn-block btn-sm" style="color:#fff; border-color:rgba(255,255,255,0.25);" onclick="App.logout()">Sign Out</button>' +
  '</div>';
  html += '</div>';
  return html;
}

function currentPageTitle(){
  var map = {
    dashboard:"Dashboard", enroll:"Enroll This Term", "my-enrollment":"My Enrollment", profile:"My Profile",
    applications:"Enrollment Applications", students:"Student Records", programs:"Programs & Curriculum",
    settings:"Term Settings", reports:"Reports & Analytics"
  };
  return map[S.route] || "Dashboard";
}

function renderRoute(u){
  if(u.role === "student"){
    switch(S.route){
      case "enroll": return renderStudentEnroll(u);
      case "my-enrollment": return renderStudentEnrollmentHistory(u);
      case "profile": return renderStudentProfile(u);
      default: return renderStudentDashboard(u);
    }
  } else {
    switch(S.route){
      case "applications": return renderAdminApplications();
      case "students": return renderAdminStudents();
      case "programs": return renderAdminPrograms();
      case "settings": return renderAdminSettings();
      case "reports": return renderAdminReports();
      default: return renderAdminDashboard();
    }
  }
}

/* ================================================================
   STUDENT: DASHBOARD
   ================================================================ */
function studentLatestEnrollment(u){
  var list = db("enrollments").filter(function(e){ return e.studentId === u.id; });
  list.sort(function(a,b){ return new Date(b.dateSubmitted) - new Date(a.dateSubmitted); });
  return list[0] || null;
}

function renderStudentDashboard(u){
  var settings = db("settings");
  var latest = studentLatestEnrollment(u);
  var allMine = db("enrollments").filter(function(e){ return e.studentId === u.id; });
  var approvedCount = allMine.filter(function(e){return e.status==="approved";}).length;
  var totalUnits = latest ? sumUnits(latest.subjects) : 0;

  var statusStamp = latest ? '<span class="stamp '+latest.status+'">'+latest.status+'</span>' : '<span class="stamp inactive">no application</span>';

  var actionCard = "";
  if(!latest || latest.status === "rejected" || latest.status === "cancelled"){
    actionCard = '<div class="card" style="border-color:var(--gold-500); background:linear-gradient(180deg,#fff,#FFFBEF);">' +
      '<div class="eyebrow">Action needed</div>' +
      '<h3 style="margin-top:6px;">You have no active enrollment for this term</h3>' +
      '<p class="muted small">AY '+escapeHtml(settings.schoolYear)+', Semester '+settings.semester+' is currently '+(settings.enrollmentOpen?"<b>open</b> for applications.":"closed. Please wait for the registrar to open enrollment.")+'</p>' +
      (settings.enrollmentOpen ? '<button class="btn btn-primary" onclick="App.go(\'enroll\')">Start Enrollment →</button>' : '') +
    '</div>';
  } else if(latest.status === "pending"){
    actionCard = '<div class="card"><div class="eyebrow">Status</div><h3 style="margin-top:6px;">Your application is under review</h3><p class="muted small">Submitted '+fmtDateTime(latest.dateSubmitted)+'. The registrar will approve or return your application shortly.</p></div>';
  } else if(latest.status === "approved"){
    actionCard = '<div class="card"><div class="eyebrow">Status</div><h3 style="margin-top:6px;">You are officially enrolled 🎓</h3><p class="muted small">Approved '+fmtDateTime(latest.dateProcessed)+'. View your Certificate of Registration anytime.</p><button class="btn btn-gold" onclick="App.go(\'my-enrollment\')">View COR →</button></div>';
  }

  return '' +
  '<div class="grid grid-4" style="margin-bottom:20px;">' +
    statCard("Application Status", latest?latest.status:"—", latest? "Term "+latest.schoolYear+" · Sem "+latest.semester : "Not yet applied", true) +
    statCard("Units This Term", totalUnits, latest? latest.subjects.length+" subjects" : "—") +
    statCard("Approved Terms", approvedCount, "Enrollment history") +
    statCard("Program", u.program||"—", "Year "+(u.yearLevel||"1")) +
  '</div>' +
  '<div class="grid grid-2" style="align-items:start;">' +
    actionCard +
    '<div class="card">' +
      '<div class="eyebrow">Your details</div>' +
      '<h3 style="margin-top:6px;">Student Record</h3>' +
      '<div class="kv-list" style="margin-top:10px;">' +
        '<div><span>Student No.</span><b class="mono">'+escapeHtml(u.studentId||"—")+'</b></div>' +
        '<div><span>Full Name</span><b>'+escapeHtml(u.fullName)+'</b></div>' +
        '<div><span>Program</span><b>'+escapeHtml(u.program||"—")+'</b></div>' +
        '<div><span>Email</span><b>'+escapeHtml(u.email)+'</b></div>' +
        '<div><span>Current Status</span><b>'+statusStamp+'</b></div>' +
      '</div>' +
    '</div>' +
  '</div>';
}

function statCard(label,num,sub,isStamp){
  return '<div class="stat-card"><div class="accent-bar"></div><div class="eyebrow">'+escapeHtml(label)+'</div>' +
    (isStamp && num!=="—" ? '<div style="margin-top:8px;"><span class="stamp '+num+'">'+num+'</span></div>' : '<div class="num">'+escapeHtml(num)+'</div>') +
    '<div class="sub">'+escapeHtml(sub)+'</div></div>';
}

function sumUnits(offeringIds){
  var offerings = db("offerings");
  var map = {}; offerings.forEach(function(o){ map[o.id]=o; });
  var total = 0;
  (offeringIds||[]).forEach(function(id){ if(map[id]) total += map[id].units; });
  return total;
}

/* ================================================================
   STUDENT: ENROLL
   ================================================================ */
function renderStudentEnroll(u){
  var settings = db("settings");
  if(!settings.enrollmentOpen){
    return '<div class="card empty-state"><div class="ic">⛔</div><h3>Enrollment is currently closed</h3><p class="muted">The registrar has not opened enrollment for AY '+escapeHtml(settings.schoolYear)+', Semester '+settings.semester+' yet. Please check back later.</p></div>';
  }
  var existing = db("enrollments").filter(function(e){ return e.studentId===u.id && e.schoolYear===settings.schoolYear && e.semester===settings.semester; })[0];
  if(existing && existing.status !== "rejected" && existing.status !== "cancelled"){
    return '<div class="card empty-state"><div class="ic">✓</div><h3>You already have an application for this term</h3><p class="muted">Status: <span class="stamp '+existing.status+'" style="margin:0 4px;">'+existing.status+'</span> — visit "My Enrollment" to view details.</p><button class="btn btn-ghost" style="margin-top:10px;" onclick="App.go(\'my-enrollment\')">Go to My Enrollment</button></div>';
  }

  if(!S.enrollDraft){
    S.enrollDraft = {year: u.yearLevel || 1, chosen: []};
  }
  var draft = S.enrollDraft;
  var offerings = db("offerings").filter(function(o){ return o.program===u.program && o.year==draft.year && o.sem==settings.semester; });
  var totalUnits = 0;
  offerings.forEach(function(o){ if(draft.chosen.indexOf(o.id)>-1) totalUnits += o.units; });

  var yearOpts = [1,2,3,4].map(function(y){return '<option value="'+y+'" '+(y==draft.year?"selected":"")+'>Year '+y+'</option>';}).join("");

  var subjectsHtml = offerings.length ? offerings.map(function(o){
    var full = o.enrolledIds.length >= o.slots;
    var checked = draft.chosen.indexOf(o.id) > -1;
    return '<label class="subject-card '+(checked?"picked":"")+' '+(full&&!checked?"full":"")+'">' +
      '<input type="checkbox" '+(checked?"checked":"")+' '+(full&&!checked?"disabled":"")+' onchange="App.toggleSubject(\''+o.id+'\')">' +
      '<div class="subject-info">' +
        '<div class="code">'+escapeHtml(o.code)+' &middot; Section '+o.section+'</div>' +
        '<div class="title">'+escapeHtml(o.title)+'</div>' +
        '<div class="subject-meta">' +
          '<span>🕒 '+o.days+' &middot; '+o.time+'</span>' +
          '<span>📍 '+o.room+'</span>' +
          '<span>👤 '+escapeHtml(o.instructor)+'</span>' +
          '<span>'+(full ? '<b style="color:var(--danger);">FULL</b>' : (o.slots-o.enrolledIds.length)+' slots left')+'</span>' +
        '</div>' +
      '</div>' +
      '<div class="units-pill">'+o.units+' units</div>' +
    '</label>';
  }).join("") : '<div class="empty-state"><div class="ic">📭</div>No subjects offered yet for Year '+draft.year+', Semester '+settings.semester+' under '+escapeHtml(u.program)+'.<br><span class="small">Please contact the registrar or try another year level.</span></div>';

  return '' +
  '<div class="steps">' +
    '<div class="step done"><div class="n">✓</div><div class="lbl">Term</div></div>' +
    '<div class="step active"><div class="n">2</div><div class="lbl">Select Subjects</div></div>' +
    '<div class="step"><div class="n">3</div><div class="lbl">Submit</div></div>' +
  '</div>' +
  '<div class="card">' +
    '<div class="card-head">' +
      '<div><h3>'+escapeHtml(u.program)+' &middot; AY '+escapeHtml(settings.schoolYear)+' &middot; Semester '+settings.semester+'</h3><p class="muted small">Choose your year level to load applicable subjects, then tick the subjects you want to enroll in.</p></div>' +
      '<div class="field" style="margin:0; min-width:160px;"><label>Year Level</label><select onchange="App.setDraftYear(this.value)">'+yearOpts+'</select></div>' +
    '</div>' +
    '<div id="subject-list">' + subjectsHtml + '</div>' +
    '<div class="sticky-summary">' +
      '<div><b class="mono" style="font-size:15px;">'+totalUnits+' units selected</b> &nbsp;<span class="muted small">('+draft.chosen.length+' subjects)</span></div>' +
      '<button class="btn btn-primary" '+(draft.chosen.length===0?"disabled":"")+' onclick="App.submitEnrollment()">Review &amp; Submit Application →</button>' +
    '</div>' +
  '</div>';
}

/* ================================================================
   STUDENT: MY ENROLLMENT / COR
   ================================================================ */
function renderStudentEnrollmentHistory(u){
  var list = db("enrollments").filter(function(e){ return e.studentId===u.id; });
  list.sort(function(a,b){ return new Date(b.dateSubmitted) - new Date(a.dateSubmitted); });
  if(!list.length){
    return '<div class="card empty-state"><div class="ic">🗂️</div><h3>No enrollment records yet</h3><p class="muted">Once you submit an application it will appear here.</p><button class="btn btn-primary" style="margin-top:10px;" onclick="App.go(\'enroll\')">Enroll Now</button></div>';
  }
  var rows = list.map(function(e){
    return '<tr>' +
      '<td><b>AY '+escapeHtml(e.schoolYear)+'</b><br><span class="small muted">Semester '+e.semester+'</span></td>' +
      '<td>'+e.subjects.length+' subjects<br><span class="small muted">'+sumUnits(e.subjects)+' units</span></td>' +
      '<td><span class="stamp '+e.status+'">'+e.status+'</span></td>' +
      '<td class="small">'+fmtDateTime(e.dateSubmitted)+'</td>' +
      '<td>' +
        '<button class="btn btn-ghost btn-sm" onclick="App.viewEnrollmentDetail(\''+e.id+'\')">Details</button> ' +
        (e.status==="approved" ? '<button class="btn btn-gold btn-sm" onclick="App.viewCOR(\''+e.id+'\')">View COR</button>' : '') +
        (e.status==="pending" ? '<button class="btn btn-danger btn-sm" onclick="App.cancelApplication(\''+e.id+'\')">Cancel</button>' : '') +
      '</td>' +
    '</tr>';
  }).join("");
  return '<div class="card"><div class="table-wrap"><table><thead><tr><th>Term</th><th>Load</th><th>Status</th><th>Submitted</th><th></th></tr></thead><tbody>'+rows+'</tbody></table></div></div>';
}

function enrollmentSubjectRows(e){
  var offerings = db("offerings"); var map={}; offerings.forEach(function(o){map[o.id]=o;});
  return e.subjects.map(function(id){ return map[id]; }).filter(Boolean);
}

function viewEnrollmentDetail(id){
  var e = db("enrollments").filter(function(x){return x.id===id;})[0];
  if(!e) return;
  var subs = enrollmentSubjectRows(e);
  var rows = subs.map(function(o){
    return '<tr><td class="mono">'+escapeHtml(o.code)+'</td><td>'+escapeHtml(o.title)+'</td><td>'+o.days+' '+o.time+'</td><td>'+o.units+'</td></tr>';
  }).join("");
  var html = '' +
  '<div class="modal-head"><h3>Application Details</h3><button class="modal-close" onclick="App.closeModal()">×</button></div>' +
  '<div class="modal-body">' +
    '<div class="kv-list" style="margin-bottom:16px;">' +
      '<div><span>Term</span><b>AY '+escapeHtml(e.schoolYear)+', Semester '+e.semester+'</b></div>' +
      '<div><span>Status</span><b><span class="stamp '+e.status+'">'+e.status+'</span></b></div>' +
      '<div><span>Submitted</span><b>'+fmtDateTime(e.dateSubmitted)+'</b></div>' +
      (e.dateProcessed ? '<div><span>Processed</span><b>'+fmtDateTime(e.dateProcessed)+'</b></div>' : '') +
      (e.remarks ? '<div><span>Registrar Remarks</span><b>'+escapeHtml(e.remarks)+'</b></div>' : '') +
    '</div>' +
    '<div class="table-wrap"><table><thead><tr><th>Code</th><th>Subject</th><th>Schedule</th><th>Units</th></tr></thead><tbody>'+rows+'</tbody></table></div>' +
  '</div>' +
  '<div class="modal-foot"><button class="btn btn-ghost" onclick="App.closeModal()">Close</button></div>';
  openModal(html, {wide:true});
}

function viewCOR(id){
  var e = db("enrollments").filter(function(x){return x.id===id;})[0];
  if(!e) return;
  var stu = db("users").filter(function(u){return u.id===e.studentId;})[0];
  var subs = enrollmentSubjectRows(e);
  var totalUnits = subs.reduce(function(a,o){return a+o.units;},0);
  var refNo = "COR-"+e.schoolYear.replace(/\D/g,"").slice(0,4)+"-"+e.id.slice(-6).toUpperCase();
  var rows = subs.map(function(o){
    return '<tr><td class="mono">'+escapeHtml(o.code)+'</td><td>'+escapeHtml(o.title)+'</td><td>'+o.days+'</td><td>'+o.time+'</td><td>'+escapeHtml(o.room)+'</td><td>'+escapeHtml(o.instructor)+'</td><td style="text-align:right;">'+o.units+'</td></tr>';
  }).join("");
  var html = '' +
  '<div class="modal-head no-print"><h3>Certificate of Registration</h3><button class="modal-close" onclick="App.closeModal()">×</button></div>' +
  '<div class="modal-body">' +
    '<div id="printable-cor" class="cor" style="box-shadow:none; border:1px solid var(--line);">' +
      '<div class="cor-stamp-wrap">'+sealSVG(92,"#8F2626","#8F2626")+'</div>' +
      '<div class="cor-head">' + sealSVG(46,"#C9A227","#6E1C1C") +
        '<div class="txt"><b>Cebu Technological University</b><span>Main Campus &middot; Office of the University Registrar</span></div>' +
      '</div>' +
      '<div class="cor-title"><div class="eyebrow">Official Document</div><h2>Certificate of Registration</h2><span class="mono small muted">Reference No. '+refNo+'</span></div>' +
      '<div class="cor-grid">' +
        '<div><b>Student No.</b> '+escapeHtml(stu?stu.studentId:"—")+'</div>' +
        '<div><b>Academic Year</b> '+escapeHtml(e.schoolYear)+'</div>' +
        '<div><b>Name</b> '+escapeHtml(stu?stu.fullName:"—")+'</div>' +
        '<div><b>Semester</b> '+e.semester+'</div>' +
        '<div><b>Program</b> '+escapeHtml(stu?stu.program:"—")+'</div>' +
        '<div><b>Date Approved</b> '+fmtDate(e.dateProcessed)+'</div>' +
      '</div>' +
      '<div class="table-wrap"><table><thead><tr><th>Code</th><th>Descriptive Title</th><th>Days</th><th>Time</th><th>Room</th><th>Instructor</th><th style="text-align:right;">Units</th></tr></thead><tbody>'+rows+'</tbody></table></div>' +
      '<div class="cor-total-row"><div><b>'+totalUnits+'</b><span>Total Units</span></div><div><b>'+subs.length+'</b><span>Subjects</span></div></div>' +
      '<p class="small muted" style="margin-top:22px;">This is a system-generated certificate of registration. Valid only when the enrollment status is APPROVED by the University Registrar.</p>' +
    '</div>' +
  '</div>' +
  '<div class="modal-foot no-print"><button class="btn btn-ghost" onclick="App.closeModal()">Close</button><button class="btn btn-primary" onclick="window.print()">🖨 Print / Save PDF</button></div>';
  openModal(html, {wide:true});
}

/* ================================================================
   STUDENT: PROFILE
   ================================================================ */
function renderStudentProfile(u){
  return '' +
  '<div class="grid grid-2" style="align-items:start;">' +
    '<div class="card">' +
      '<div class="card-head"><h3>Profile Information</h3></div>' +
      '<form onsubmit="App.saveProfile(event)">' +
        '<div class="field"><label>Full Name</label><input type="text" id="pf-name" value="'+escapeHtml(u.fullName)+'" required></div>' +
        '<div class="field"><label>Email</label><input type="email" id="pf-email" value="'+escapeHtml(u.email)+'" required></div>' +
        '<div class="field"><label>Student No.</label><input type="text" value="'+escapeHtml(u.studentId||"Assigned upon first approval")+'" disabled></div>' +
        '<div class="field"><label>Program</label><input type="text" value="'+escapeHtml(u.program)+'" disabled></div>' +
        '<button class="btn btn-primary" type="submit">Save Changes</button>' +
      '</form>' +
    '</div>' +
    '<div class="card">' +
      '<div class="card-head"><h3>Change Password</h3></div>' +
      '<form onsubmit="App.changePassword(event)">' +
        '<div class="field"><label>Current Password</label><input type="password" id="pw-current" required></div>' +
        '<div class="field"><label>New Password</label><input type="password" id="pw-new" minlength="6" required></div>' +
        '<button class="btn btn-ghost" type="submit">Update Password</button>' +
      '</form>' +
    '</div>' +
  '</div>';
}

/* ================================================================
   ADMIN: DASHBOARD
   ================================================================ */
function renderAdminDashboard(){
  var settings = db("settings");
  var enrollments = db("enrollments");
  var students = db("users").filter(function(u){return u.role==="student";});
  var pending = enrollments.filter(function(e){return e.status==="pending";});
  var approved = enrollments.filter(function(e){return e.status==="approved";});
  var programs = db("programs");

  var recentRows = enrollments.slice().sort(function(a,b){return new Date(b.dateSubmitted)-new Date(a.dateSubmitted);}).slice(0,6).map(function(e){
    var stu = students.filter(function(s){return s.id===e.studentId;})[0];
    return '<tr><td>'+escapeHtml(stu?stu.fullName:"—")+'<br><span class="small muted">'+escapeHtml(stu?stu.program:"")+'</span></td><td><span class="stamp '+e.status+'">'+e.status+'</span></td><td class="small">'+fmtDateTime(e.dateSubmitted)+'</td><td><button class="btn btn-ghost btn-sm" onclick="App.go(\'applications\')">Review</button></td></tr>';
  }).join("");

  return '' +
  '<div class="grid grid-4" style="margin-bottom:20px;">' +
    statCard("Total Students", students.length, "Registered accounts") +
    statCard("Pending Applications", pending.length, "Awaiting your review") +
    statCard("Approved This Term", approved.filter(function(e){return e.schoolYear===settings.schoolYear && e.semester===settings.semester;}).length, "AY "+settings.schoolYear) +
    statCard("Active Programs", programs.filter(function(p){return p.active;}).length, "Curriculum tracks") +
  '</div>' +
  '<div class="grid grid-2" style="align-items:start;">' +
    '<div class="card">' +
      '<div class="card-head"><h3>Recent Applications</h3><button class="btn btn-ghost btn-sm" onclick="App.go(\'applications\')">View all</button></div>' +
      (recentRows ? '<div class="table-wrap"><table><thead><tr><th>Student</th><th>Status</th><th>Submitted</th><th></th></tr></thead><tbody>'+recentRows+'</tbody></table></div>' : '<div class="empty-state">No applications yet.</div>') +
    '</div>' +
    '<div class="card">' +
      '<div class="card-head"><h3>Current Term</h3></div>' +
      '<div class="kv-list">' +
        '<div><span>School Year</span><b>'+escapeHtml(settings.schoolYear)+'</b></div>' +
        '<div><span>Semester</span><b>'+settings.semester+'</b></div>' +
        '<div><span>Enrollment Status</span><b><span class="stamp '+(settings.enrollmentOpen?"approved":"rejected")+'">'+(settings.enrollmentOpen?"open":"closed")+'</span></b></div>' +
      '</div>' +
      '<button class="btn btn-gold" style="margin-top:14px;" onclick="App.go(\'settings\')">Manage Term Settings →</button>' +
    '</div>' +
  '</div>';
}

/* ================================================================
   ADMIN: APPLICATIONS
   ================================================================ */
var appFilter = {status:"all", q:""};
function renderAdminApplications(){
  var enrollments = db("enrollments");
  var students = db("users");
  var stuMap = {}; students.forEach(function(s){stuMap[s.id]=s;});

  var filtered = enrollments.filter(function(e){
    var stu = stuMap[e.studentId] || {};
    var matchesStatus = appFilter.status==="all" || e.status===appFilter.status;
    var q = appFilter.q.toLowerCase();
    var matchesQ = !q || (stu.fullName||"").toLowerCase().indexOf(q)>-1 || (stu.studentId||"").toLowerCase().indexOf(q)>-1 || (stu.program||"").toLowerCase().indexOf(q)>-1;
    return matchesStatus && matchesQ;
  });
  filtered.sort(function(a,b){return new Date(b.dateSubmitted)-new Date(a.dateSubmitted);});

  var rows = filtered.map(function(e){
    var stu = stuMap[e.studentId] || {};
    return '<tr>' +
      '<td><b>'+escapeHtml(stu.fullName||"—")+'</b><br><span class="small muted mono">'+escapeHtml(stu.studentId||stu.username||"")+'</span></td>' +
      '<td>'+escapeHtml(stu.program||"—")+'</td>' +
      '<td>AY '+escapeHtml(e.schoolYear)+'<br><span class="small muted">Sem '+e.semester+'</span></td>' +
      '<td>'+e.subjects.length+' subj &middot; '+sumUnits(e.subjects)+' u</td>' +
      '<td><span class="stamp '+e.status+'">'+e.status+'</span></td>' +
      '<td class="small">'+fmtDateTime(e.dateSubmitted)+'</td>' +
      '<td><button class="btn btn-ghost btn-sm" onclick="App.reviewApplication(\''+e.id+'\')">Review</button></td>' +
    '</tr>';
  }).join("");

  return '' +
  '<div class="card">' +
    '<div class="toolbar">' +
      '<input class="search-input" type="text" placeholder="Search by name, student no., or program…" value="'+escapeHtml(appFilter.q)+'" oninput="App.setAppFilter(\'q\',this.value)">' +
      '<select onchange="App.setAppFilter(\'status\',this.value)">' +
        '<option value="all" '+(appFilter.status==="all"?"selected":"")+'>All statuses</option>' +
        '<option value="pending" '+(appFilter.status==="pending"?"selected":"")+'>Pending</option>' +
        '<option value="approved" '+(appFilter.status==="approved"?"selected":"")+'>Approved</option>' +
        '<option value="rejected" '+(appFilter.status==="rejected"?"selected":"")+'>Rejected</option>' +
        '<option value="cancelled" '+(appFilter.status==="cancelled"?"selected":"")+'>Cancelled</option>' +
      '</select>' +
      '<span class="badge">'+filtered.length+' result(s)</span>' +
    '</div>' +
    (rows ? '<div class="table-wrap"><table><thead><tr><th>Student</th><th>Program</th><th>Term</th><th>Load</th><th>Status</th><th>Submitted</th><th></th></tr></thead><tbody>'+rows+'</tbody></table></div>' :
      '<div class="empty-state"><div class="ic">🗂️</div>No applications match your filters.</div>') +
  '</div>';
}

function reviewApplication(id){
  var e = db("enrollments").filter(function(x){return x.id===id;})[0];
  if(!e) return;
  var stu = db("users").filter(function(u){return u.id===e.studentId;})[0];
  var subs = enrollmentSubjectRows(e);
  var totalUnits = subs.reduce(function(a,o){return a+o.units;},0);
  var rows = subs.map(function(o){
    return '<tr><td class="mono">'+escapeHtml(o.code)+'</td><td>'+escapeHtml(o.title)+'</td><td>'+o.days+' '+o.time+'</td><td>'+escapeHtml(o.room)+'</td><td style="text-align:right;">'+o.units+'</td></tr>';
  }).join("");
  var html = '' +
  '<div class="modal-head"><h3>Review Application</h3><button class="modal-close" onclick="App.closeModal()">×</button></div>' +
  '<div class="modal-body">' +
    '<div class="kv-list" style="margin-bottom:14px;">' +
      '<div><span>Student</span><b>'+escapeHtml(stu?stu.fullName:"—")+' ('+escapeHtml(stu?stu.email:"")+')</b></div>' +
      '<div><span>Program</span><b>'+escapeHtml(stu?stu.program:"—")+'</b></div>' +
      '<div><span>Term</span><b>AY '+escapeHtml(e.schoolYear)+', Semester '+e.semester+'</b></div>' +
      '<div><span>Current Status</span><b><span class="stamp '+e.status+'">'+e.status+'</span></b></div>' +
    '</div>' +
    '<div class="table-wrap"><table><thead><tr><th>Code</th><th>Title</th><th>Schedule</th><th>Room</th><th style="text-align:right;">Units</th></tr></thead><tbody>'+rows+'</tbody></table></div>' +
    '<div style="text-align:right; margin:8px 0 16px;"><b class="mono">'+totalUnits+' total units</b></div>' +
    '<div class="field"><label>Registrar Remarks (optional)</label><textarea id="rv-remarks" placeholder="e.g. Please settle outstanding balance before final approval.">'+escapeHtml(e.remarks||"")+'</textarea></div>' +
  '</div>' +
  '<div class="modal-foot">' +
    (e.status==="pending" ? '<button class="btn btn-danger" onclick="App.decideApplication(\''+e.id+'\',\'rejected\')">Reject</button><button class="btn btn-primary" onclick="App.decideApplication(\''+e.id+'\',\'approved\')">Approve</button>' :
      '<button class="btn btn-ghost" onclick="App.closeModal()">Close</button>') +
  '</div>';
  openModal(html, {wide:true});
}

/* ================================================================
   ADMIN: STUDENTS
   ================================================================ */
var studentFilter = {q:"", program:"all"};
function renderAdminStudents(){
  var students = db("users").filter(function(u){return u.role==="student";});
  var programs = db("programs");
  var enrollments = db("enrollments");

  var filtered = students.filter(function(s){
    var q = studentFilter.q.toLowerCase();
    var matchesQ = !q || s.fullName.toLowerCase().indexOf(q)>-1 || (s.studentId||"").toLowerCase().indexOf(q)>-1 || s.username.toLowerCase().indexOf(q)>-1;
    var matchesProg = studentFilter.program==="all" || s.program===studentFilter.program;
    return matchesQ && matchesProg;
  });

  var progOpts = programs.map(function(p){ return '<option value="'+p.code+'" '+(studentFilter.program===p.code?"selected":"")+'>'+p.code+'</option>'; }).join("");

  var rows = filtered.map(function(s){
    var latest = enrollments.filter(function(e){return e.studentId===s.id;}).sort(function(a,b){return new Date(b.dateSubmitted)-new Date(a.dateSubmitted);})[0];
    return '<tr>' +
      '<td><div class="user-chip" style="margin:0;"><div class="user-avatar" style="background:var(--red-800); color:#fff;">'+initials(s.fullName)+'</div><div class="user-meta"><b style="color:var(--ink-900);">'+escapeHtml(s.fullName)+'</b><span style="color:var(--grey-400);">'+escapeHtml(s.username)+'</span></div></div></td>' +
      '<td class="mono">'+escapeHtml(s.studentId||"—")+'</td>' +
      '<td>'+escapeHtml(s.program||"—")+'</td>' +
      '<td>'+escapeHtml(s.email)+'</td>' +
      '<td><span class="stamp '+(s.status==="active"?"active":"inactive")+'">'+s.status+'</span></td>' +
      '<td>'+(latest ? '<span class="stamp '+latest.status+'">'+latest.status+'</span>' : '<span class="muted small">none</span>')+'</td>' +
      '<td>' +
        '<button class="btn btn-ghost btn-sm" onclick="App.viewStudent(\''+s.id+'\')">View</button> ' +
        '<button class="btn btn-danger btn-sm" onclick="App.deleteStudent(\''+s.id+'\')">Delete</button>' +
      '</td>' +
    '</tr>';
  }).join("");

  return '' +
  '<div class="card">' +
    '<div class="toolbar">' +
      '<input class="search-input" type="text" placeholder="Search students…" value="'+escapeHtml(studentFilter.q)+'" oninput="App.setStudentFilter(\'q\',this.value)">' +
      '<select onchange="App.setStudentFilter(\'program\',this.value)"><option value="all">All programs</option>'+progOpts+'</select>' +
      '<span class="badge">'+filtered.length+' student(s)</span>' +
    '</div>' +
    (rows ? '<div class="table-wrap"><table><thead><tr><th>Student</th><th>Student No.</th><th>Program</th><th>Email</th><th>Account</th><th>Latest App.</th><th></th></tr></thead><tbody>'+rows+'</tbody></table></div>' :
      '<div class="empty-state"><div class="ic">👥</div>No students found.</div>') +
  '</div>';
}

function viewStudent(id){
  var s = db("users").filter(function(u){return u.id===id;})[0];
  if(!s) return;
  var mine = db("enrollments").filter(function(e){return e.studentId===id;});
  var rows = mine.map(function(e){
    return '<tr><td>AY '+escapeHtml(e.schoolYear)+' Sem '+e.semester+'</td><td>'+e.subjects.length+' subj</td><td><span class="stamp '+e.status+'">'+e.status+'</span></td></tr>';
  }).join("");
  var html = '' +
  '<div class="modal-head"><h3>Student Record</h3><button class="modal-close" onclick="App.closeModal()">×</button></div>' +
  '<div class="modal-body">' +
    '<div class="kv-list" style="margin-bottom:14px;">' +
      '<div><span>Full Name</span><b>'+escapeHtml(s.fullName)+'</b></div>' +
      '<div><span>Student No.</span><b class="mono">'+escapeHtml(s.studentId||"Not yet assigned")+'</b></div>' +
      '<div><span>Program</span><b>'+escapeHtml(s.program)+'</b></div>' +
      '<div><span>Email</span><b>'+escapeHtml(s.email)+'</b></div>' +
      '<div><span>Username</span><b class="mono">'+escapeHtml(s.username)+'</b></div>' +
      '<div><span>Account Status</span><b><span class="stamp '+(s.status==="active"?"active":"inactive")+'">'+s.status+'</span></b></div>' +
    '</div>' +
    '<h4 style="font-size:13px; text-transform:uppercase; letter-spacing:.5px; color:var(--grey-600); margin-bottom:8px;">Enrollment History</h4>' +
    (rows ? '<div class="table-wrap"><table><thead><tr><th>Term</th><th>Load</th><th>Status</th></tr></thead><tbody>'+rows+'</tbody></table></div>' : '<p class="muted small">No enrollment records.</p>') +
  '</div>' +
  '<div class="modal-foot">' +
    '<button class="btn btn-danger" onclick="App.toggleStudentStatus(\''+s.id+'\')">'+(s.status==="active"?"Deactivate Account":"Reactivate Account")+'</button>' +
    '<button class="btn btn-ghost" onclick="App.closeModal()">Close</button>' +
  '</div>';
  openModal(html);
}

/* ================================================================
   ADMIN: PROGRAMS & CURRICULUM
   ================================================================ */
var progViewCode = null;
function renderAdminPrograms(){
  var programs = db("programs");
  if(!progViewCode && programs.length) progViewCode = programs[0].code;

  var cardsHtml = programs.map(function(p){
    var offeringCount = db("offerings").filter(function(o){return o.program===p.code;}).length;
    return '<div class="card" style="cursor:pointer; border-color:'+(progViewCode===p.code?"var(--red-600)":"var(--line)")+';" onclick="App.setProgView(\''+p.code+'\')">' +
      '<div class="card-head" style="margin-bottom:6px;"><h3 style="font-size:14px;">'+escapeHtml(p.code)+'</h3><span class="stamp '+(p.active?"active":"inactive")+'">'+(p.active?"active":"inactive")+'</span></div>' +
      '<p class="small muted" style="margin:0;">'+escapeHtml(p.name)+'</p>' +
      '<p class="small" style="margin-top:8px;">'+offeringCount+' curriculum entries</p>' +
      '<button class="btn btn-danger btn-sm" style="margin-top:10px;" onclick="event.stopPropagation(); App.deleteProgram(\''+p.code+'\')">Delete</button>' +
    '</div>';
  }).join("");

  var curriculumHtml = "";
  if(progViewCode){
    var offerings = db("offerings").filter(function(o){return o.program===progViewCode;});
    var byTerm = {};
    offerings.forEach(function(o){ var k=o.year+"-"+o.sem; (byTerm[k]=byTerm[k]||[]).push(o); });
    var keys = Object.keys(byTerm).sort();
    var termsHtml = keys.map(function(k){
      var parts = k.split("-");
      var rows = byTerm[k].map(function(o){
        return '<tr>' +
          '<td class="mono">'+escapeHtml(o.code)+'</td>' +
          '<td>'+escapeHtml(o.title)+'</td>' +
          '<td>'+o.units+'</td>' +
          '<td>'+o.days+' '+o.time+'</td>' +
          '<td>'+escapeHtml(o.room)+'</td>' +
          '<td>'+o.enrolledIds.length+' / '+o.slots+'</td>' +
          '<td><button class="btn btn-ghost btn-sm" onclick="App.editOffering(\''+o.id+'\')">Edit</button> <button class="btn btn-danger btn-sm" onclick="App.deleteOffering(\''+o.id+'\')">Del</button></td>' +
        '</tr>';
      }).join("");
      return '<div style="margin-bottom:18px;"><div class="eyebrow" style="margin-bottom:8px;">Year '+parts[0]+' &middot; Semester '+parts[1]+'</div>' +
        '<div class="table-wrap"><table><thead><tr><th>Code</th><th>Title</th><th>Units</th><th>Schedule</th><th>Room</th><th>Slots</th><th></th></tr></thead><tbody>'+rows+'</tbody></table></div></div>';
    }).join("");
    curriculumHtml = '<div class="card">' +
      '<div class="card-head"><h3>'+escapeHtml(progViewCode)+' Curriculum</h3><button class="btn btn-primary btn-sm" onclick="App.openOfferingForm()">+ Add Subject Offering</button></div>' +
      (termsHtml || '<div class="empty-state">No curriculum entries yet.</div>') +
    '</div>';
  }

  return '' +
  '<div class="card-head" style="margin-bottom:14px;"><h3 style="font-size:15px;">Programs</h3><button class="btn btn-gold btn-sm" onclick="App.openProgramForm()">+ Add Program</button></div>' +
  '<div class="grid grid-3" style="margin-bottom:22px;">' + cardsHtml + '</div>' +
  curriculumHtml;
}

function openProgramForm(){
  var html = '' +
  '<div class="modal-head"><h3>Add Program</h3><button class="modal-close" onclick="App.closeModal()">×</button></div>' +
  '<div class="modal-body">' +
    '<div class="field"><label>Program Code</label><input type="text" id="pg-code" placeholder="e.g. BSHM"></div>' +
    '<div class="field"><label>Program Name</label><input type="text" id="pg-name" placeholder="e.g. BS Hospitality Management"></div>' +
    '<div class="field"><label>Department / College</label><input type="text" id="pg-dept" placeholder="e.g. College of Hospitality Management"></div>' +
  '</div>' +
  '<div class="modal-foot"><button class="btn btn-ghost" onclick="App.closeModal()">Cancel</button><button class="btn btn-primary" onclick="App.saveProgram()">Save Program</button></div>';
  openModal(html);
}

function openOfferingForm(offeringId){
  var editing = offeringId ? db("offerings").filter(function(o){return o.id===offeringId;})[0] : null;
  var html = '' +
  '<div class="modal-head"><h3>'+(editing?"Edit":"Add")+' Subject Offering</h3><button class="modal-close" onclick="App.closeModal()">×</button></div>' +
  '<div class="modal-body">' +
    '<input type="hidden" id="of-id" value="'+(editing?editing.id:"")+'">' +
    '<div class="row-2">' +
      '<div class="field"><label>Year Level</label><select id="of-year">'+[1,2,3,4].map(function(y){return '<option value="'+y+'" '+(editing&&editing.year==y?"selected":"")+'>Year '+y+'</option>';}).join("")+'</select></div>' +
      '<div class="field"><label>Semester</label><select id="of-sem"><option value="1" '+(editing&&editing.sem==1?"selected":"")+'>1st</option><option value="2" '+(editing&&editing.sem==2?"selected":"")+'>2nd</option></select></div>' +
    '</div>' +
    '<div class="row-2">' +
      '<div class="field"><label>Subject Code</label><input type="text" id="of-code" value="'+(editing?escapeHtml(editing.code):"")+'" placeholder="e.g. ITE301"></div>' +
      '<div class="field"><label>Units</label><input type="number" id="of-units" value="'+(editing?editing.units:3)+'" min="1" max="6"></div>' +
    '</div>' +
    '<div class="field"><label>Descriptive Title</label><input type="text" id="of-title" value="'+(editing?escapeHtml(editing.title):"")+'" placeholder="e.g. Systems Integration and Architecture"></div>' +
    '<div class="row-2">' +
      '<div class="field"><label>Section</label><input type="text" id="of-section" value="'+(editing?editing.section:"A")+'"></div>' +
      '<div class="field"><label>Slots</label><input type="number" id="of-slots" value="'+(editing?editing.slots:40)+'" min="1"></div>' +
    '</div>' +
    '<div class="row-2">' +
      '<div class="field"><label>Days</label><input type="text" id="of-days" value="'+(editing?editing.days:"MWF")+'"></div>' +
      '<div class="field"><label>Time</label><input type="text" id="of-time" value="'+(editing?editing.time:"08:00-09:00")+'"></div>' +
    '</div>' +
    '<div class="row-2">' +
      '<div class="field"><label>Room</label><input type="text" id="of-room" value="'+(editing?escapeHtml(editing.room):"")+'"></div>' +
      '<div class="field"><label>Instructor</label><input type="text" id="of-instructor" value="'+(editing?escapeHtml(editing.instructor):"")+'"></div>' +
    '</div>' +
  '</div>' +
  '<div class="modal-foot"><button class="btn btn-ghost" onclick="App.closeModal()">Cancel</button><button class="btn btn-primary" onclick="App.saveOffering()">Save Offering</button></div>';
  openModal(html, {wide:true});
}

/* ================================================================
   ADMIN: SETTINGS
   ================================================================ */
function renderAdminSettings(){
  var s = db("settings");
  var termEditor = cloudSettings ?
    '<div class="kv-list">' +
      '<div><span>School Year</span><b>'+escapeHtml(s.schoolYear)+'</b></div>' +
      '<div><span>Semester</span><b>'+s.semester+'</b></div>' +
      '<div><span>Enrollment</span><b>'+(s.enrollmentOpen?"Open":"Closed")+'</b></div>' +
    '</div>' +
    '<p class="muted small">Edit the shared term in <a href="https://console.firebase.google.com/project/'+FIRESTORE_PROJECT+'/firestore" target="_blank" rel="noopener">Firebase Console</a> under <code>'+ENROLLMENT_SETTINGS_PATH+'</code>.</p>' :
    '<p class="muted small">Firestore is unavailable. Changes apply to this browser’s demo data.</p>' +
    '<form onsubmit="App.saveSettings(event)">' +
      '<div class="field"><label>School Year</label><input type="text" id="st-sy" value="'+escapeHtml(s.schoolYear)+'" placeholder="e.g. 2026–2027"></div>' +
      '<div class="field"><label>Semester</label><select id="st-sem"><option value="1" '+(s.semester==1?"selected":"")+'>1st Semester</option><option value="2" '+(s.semester==2?"selected":"")+'>2nd Semester</option><option value="3" '+(s.semester==3?"selected":"")+'>Summer</option></select></div>' +
      '<div class="checkline" style="margin-bottom:18px;"><input type="checkbox" id="st-open" '+(s.enrollmentOpen?"checked":"")+'> <label style="margin:0;">Enrollment is open for students to apply</label></div>' +
      '<button class="btn btn-primary" type="submit">Save Term Settings</button>' +
    '</form>';
  return '' +
  '<div class="grid grid-2" style="align-items:start;">' +
    '<div class="card">' +
      '<div class="card-head"><h3>Academic Term</h3></div>' +
      termEditor +
    '</div>' +
    '<div class="card">' +
      '<div class="card-head"><h3>Danger Zone</h3></div>' +
      '<p class="muted small">Reset all demo data back to the original seed (admin account, programs, curriculum). This clears all students and applications created during this session.</p>' +
      '<button class="btn btn-danger" onclick="App.resetAllData()">Reset Demo Data</button>' +
    '</div>' +
  '</div>';
}

/* ================================================================
   ADMIN: REPORTS
   ================================================================ */
function renderAdminReports(){
  var programs = db("programs");
  var students = db("users").filter(function(u){return u.role==="student";});
  var enrollments = db("enrollments");

  var maxCount = 1;
  var progCounts = programs.map(function(p){
    var c = students.filter(function(s){return s.program===p.code;}).length;
    maxCount = Math.max(maxCount, c);
    return {code:p.code, count:c};
  });
  var bars = progCounts.map(function(pc){
    var h = Math.round((pc.count/maxCount)*140) || 4;
    return '<div class="bar-col"><div class="bar-val">'+pc.count+'</div><div class="bar-fill" style="height:'+h+'px;"></div><div class="bar-label">'+pc.code+'</div></div>';
  }).join("");

  var statusCounts = {pending:0,approved:0,rejected:0,cancelled:0};
  enrollments.forEach(function(e){ statusCounts[e.status] = (statusCounts[e.status]||0)+1; });

  return '' +
  '<div class="grid grid-2" style="align-items:start;">' +
    '<div class="card">' +
      '<div class="card-head"><h3>Students per Program</h3></div>' +
      (progCounts.some(function(p){return p.count>0;}) ? '<div class="bars">'+bars+'</div>' : '<div class="empty-state">No student data yet.</div>') +
    '</div>' +
    '<div class="card">' +
      '<div class="card-head"><h3>Applications by Status</h3></div>' +
      '<div class="kv-list">' +
        '<div><span><span class="stamp pending" style="margin-right:8px;"></span>Pending</span><b>'+statusCounts.pending+'</b></div>' +
        '<div><span><span class="stamp approved" style="margin-right:8px;"></span>Approved</span><b>'+statusCounts.approved+'</b></div>' +
        '<div><span><span class="stamp rejected" style="margin-right:8px;"></span>Rejected</span><b>'+statusCounts.rejected+'</b></div>' +
        '<div><span><span class="stamp cancelled" style="margin-right:8px;"></span>Cancelled</span><b>'+statusCounts.cancelled+'</b></div>' +
      '</div>' +
    '</div>' +
  '</div>';
}

/* ================================================================
   ACTIONS (exposed on window.App)
   ================================================================ */
var App = {};

App.setAuthMode = function(mode){ authMode = mode; authError=""; render(); };

App.doLogin = function(ev){
  ev.preventDefault();
  var username = document.getElementById("li-username").value.trim();
  var password = document.getElementById("li-password").value;
  var users = db("users");
  var u = users.filter(function(x){ return x.username.toLowerCase()===username.toLowerCase() && x.password===password; })[0];
  if(!u){ authError = "Invalid username or password."; render(); return; }
  if(u.status === "inactive"){ authError = "This account has been deactivated. Contact the registrar."; render(); return; }
  S.session = {userId:u.id};
  lsSet(LS_KEYS.session, S.session);
  authError = "";
  S.route = "dashboard";
  render();
  toast("Welcome back, "+u.fullName+"!", "success");
};

App.doRegister = function(ev){
  ev.preventDefault();
  var name = document.getElementById("rg-name").value.trim();
  var email = document.getElementById("rg-email").value.trim();
  var program = document.getElementById("rg-program").value;
  var username = document.getElementById("rg-username").value.trim();
  var password = document.getElementById("rg-password").value;
  if(!program){ authError = "Please select a program."; render(); return; }
  var users = db("users");
  if(users.some(function(u){return u.username.toLowerCase()===username.toLowerCase();})){
    authError = "That username is already taken."; render(); return;
  }
  var newUser = {
    id: uid("usr"), role:"student", username:username, password:password,
    fullName:name, email:email, program:program, yearLevel:1,
    studentId:null, status:"active", createdAt:new Date().toISOString()
  };
  users.push(newUser);
  saveDb("users", users);
  S.session = {userId:newUser.id};
  lsSet(LS_KEYS.session, S.session);
  authError = "";
  S.route = "dashboard";
  render();
  toast("Account created — welcome to CTU Main Campus!", "success");
};

App.logout = function(){
  S.session = null;
  lsSet(LS_KEYS.session, null);
  S.route = "dashboard";
  render();
};

App.go = function(route){
  S.route = route; S.sidebarOpen = false;
  if(route !== "enroll"){ S.enrollDraft = null; }
  render();
  window.scrollTo(0,0);
};

App.toggleSidebar = function(){ S.sidebarOpen = !S.sidebarOpen; render(); };
App.closeModal = closeModal;

/* ---- student: enroll flow ---- */
App.setDraftYear = function(y){ S.enrollDraft.year = parseInt(y,10); S.enrollDraft.chosen=[]; render(); };
App.toggleSubject = function(offeringId){
  var draft = S.enrollDraft;
  var idx = draft.chosen.indexOf(offeringId);
  if(idx>-1){ draft.chosen.splice(idx,1); render(); return; }

  // conflict check
  var offerings = db("offerings"); var map={}; offerings.forEach(function(o){map[o.id]=o;});
  var target = map[offeringId];
  var conflict = draft.chosen.some(function(id){
    var o = map[id];
    return sharesDay(o.days,target.days) && timesOverlap(o.time,target.time);
  });
  if(conflict){ toast("Schedule conflict with another selected subject.", "error"); return; }
  draft.chosen.push(offeringId);
  render();
};
function sharesDay(a,b){
  var da = a.split(""), db_ = b.split("");
  // handle TH as unit (not T+H separately) — quick normalize
  function norm(s){ return s.replace("TH","H"); }
  var A = norm(a).split(""), B = norm(b).split("");
  return A.some(function(c){ return B.indexOf(c) > -1; });
}
function timesOverlap(t1,t2){
  function parse(t){
    var parts = t.split("-");
    return [toMinutes(parts[0]), toMinutes(parts[1])];
  }
  function toMinutes(hm){ var p=hm.split(":"); return parseInt(p[0],10)*60+parseInt(p[1],10); }
  var A = parse(t1), B = parse(t2);
  return A[0] < B[1] && B[0] < A[1];
}

App.submitEnrollment = function(){
  var u = currentUser();
  var settings = db("settings");
  var draft = S.enrollDraft;
  if(!draft.chosen.length) return;
  var enrollments = db("enrollments");
  var rec = {
    id: uid("enr"), studentId:u.id, schoolYear:settings.schoolYear, semester:settings.semester,
    program:u.program, yearLevel:draft.year, subjects:draft.chosen.slice(),
    status:"pending", dateSubmitted:new Date().toISOString(), dateProcessed:null, remarks:""
  };
  enrollments.push(rec);
  saveDb("enrollments", enrollments);

  // update yearLevel on user + bump offering enrolledIds (soft reserve)
  var users = db("users");
  users = users.map(function(x){ if(x.id===u.id){ x.yearLevel = draft.year; } return x; });
  saveDb("users", users);

  var offerings = db("offerings");
  offerings = offerings.map(function(o){
    if(draft.chosen.indexOf(o.id)>-1 && o.enrolledIds.indexOf(u.id)===-1){ o.enrolledIds.push(u.id); }
    return o;
  });
  saveDb("offerings", offerings);

  S.enrollDraft = null;
  S.route = "my-enrollment";
  render();
  toast("Application submitted! Awaiting registrar approval.", "success");
};

App.cancelApplication = function(id){
  confirmAction("Cancel this application?", "This cannot be undone. Reserved slots will be released.", function(){
    var enrollments = db("enrollments");
    var target = enrollments.filter(function(e){return e.id===id;})[0];
    if(!target) return;
    target.status = "cancelled";
    saveDb("enrollments", enrollments);
    releaseSlots(target);
    render();
    toast("Application cancelled.");
  });
};

function releaseSlots(enrollmentRec){
  var offerings = db("offerings");
  offerings = offerings.map(function(o){
    var i = enrollmentRec.subjects.indexOf(o.id);
    if(i>-1){ var j = o.enrolledIds.indexOf(enrollmentRec.studentId); if(j>-1) o.enrolledIds.splice(j,1); }
    return o;
  });
  saveDb("offerings", offerings);
}

App.viewEnrollmentDetail = viewEnrollmentDetail;
App.viewCOR = viewCOR;

/* ---- student: profile ---- */
App.saveProfile = function(ev){
  ev.preventDefault();
  var u = currentUser();
  var name = document.getElementById("pf-name").value.trim();
  var email = document.getElementById("pf-email").value.trim();
  var users = db("users").map(function(x){ if(x.id===u.id){ x.fullName=name; x.email=email; } return x; });
  saveDb("users", users);
  render();
  toast("Profile updated.", "success");
};
App.changePassword = function(ev){
  ev.preventDefault();
  var u = currentUser();
  var cur = document.getElementById("pw-current").value;
  var next = document.getElementById("pw-new").value;
  if(cur !== u.password){ toast("Current password is incorrect.", "error"); return; }
  var users = db("users").map(function(x){ if(x.id===u.id){ x.password=next; } return x; });
  saveDb("users", users);
  toast("Password updated.", "success");
  document.getElementById("pw-current").value="";
  document.getElementById("pw-new").value="";
};

/* ---- admin: applications ---- */
App.setAppFilter = function(key,val){ appFilter[key]=val; render(); };
App.reviewApplication = reviewApplication;
App.decideApplication = function(id, decision){
  var enrollments = db("enrollments");
  var target = enrollments.filter(function(e){return e.id===id;})[0];
  if(!target) return;
  var remarksEl = document.getElementById("rv-remarks");
  target.remarks = remarksEl ? remarksEl.value.trim() : target.remarks;
  target.status = decision;
  target.dateProcessed = new Date().toISOString();

  if(decision === "rejected"){ releaseSlots(target); }

  if(decision === "approved"){
    var users = db("users");
    users = users.map(function(u){
      if(u.id===target.studentId && !u.studentId){
        u.studentId = genStudentNumber(target.schoolYear);
      }
      return u;
    });
    saveDb("users", users);
  }
  saveDb("enrollments", enrollments);
  closeModal();
  render();
  toast("Application "+decision+".", decision==="approved"?"success":"error");
};
function genStudentNumber(schoolYear){
  var yr = (schoolYear.match(/\d{4}/)||["2026"])[0];
  var n = Math.floor(1000+Math.random()*8999);
  return yr+"-"+n;
}

/* ---- admin: students ---- */
App.setStudentFilter = function(key,val){ studentFilter[key]=val; render(); };
App.viewStudent = viewStudent;
App.toggleStudentStatus = function(id){
  var users = db("users").map(function(u){ if(u.id===id){ u.status = u.status==="active"?"inactive":"active"; } return u; });
  saveDb("users", users);
  closeModal(); render();
  toast("Student account updated.");
};
App.deleteStudent = function(id){
  confirmAction("Delete this student?", "This removes the account and all their enrollment records permanently.", function(){
    var users = db("users").filter(function(u){return u.id!==id;});
    saveDb("users", users);
    var enrollments = db("enrollments").filter(function(e){
      if(e.studentId===id){ releaseSlots(e); return false; }
      return true;
    });
    saveDb("enrollments", enrollments);
    render();
    toast("Student deleted.");
  });
};

/* ---- admin: programs & curriculum ---- */
App.setProgView = function(code){ progViewCode = code; render(); };
App.openProgramForm = openProgramForm;
App.saveProgram = function(){
  var code = document.getElementById("pg-code").value.trim().toUpperCase();
  var name = document.getElementById("pg-name").value.trim();
  var dept = document.getElementById("pg-dept").value.trim();
  if(!code || !name){ toast("Program code and name are required.", "error"); return; }
  var programs = db("programs");
  if(programs.some(function(p){return p.code===code;})){ toast("Program code already exists.", "error"); return; }
  programs.push({code:code, name:name, dept:dept, active:true});
  saveDb("programs", programs);
  progViewCode = code;
  closeModal(); render();
  toast("Program added.", "success");
};
App.deleteProgram = function(code){
  var offeringCount = db("offerings").filter(function(o){return o.program===code;}).length;
  var studentCount = db("users").filter(function(u){return u.role==="student" && u.program===code;}).length;
  if(offeringCount>0 || studentCount>0){
    toast("Can't delete "+code+": it still has "+offeringCount+" curriculum entr"+(offeringCount===1?"y":"ies")+" and "+studentCount+" student(s). Remove those first.", "error");
    return;
  }
  confirmAction("Delete this program?", "This permanently removes "+code+" from the list of programs.", function(){
    var programs = db("programs").filter(function(p){return p.code!==code;});
    saveDb("programs", programs);
    if(progViewCode===code){ progViewCode = programs.length ? programs[0].code : null; }
    render();
    toast("Program deleted.");
  });
};
App.openOfferingForm = openOfferingForm;
App.editOffering = function(id){ openOfferingForm(id); };
App.saveOffering = function(){
  var id = document.getElementById("of-id").value;
  var payload = {
    program: progViewCode,
    year: parseInt(document.getElementById("of-year").value,10),
    sem: parseInt(document.getElementById("of-sem").value,10),
    code: document.getElementById("of-code").value.trim(),
    title: document.getElementById("of-title").value.trim(),
    units: parseInt(document.getElementById("of-units").value,10) || 3,
    section: document.getElementById("of-section").value.trim() || "A",
    slots: parseInt(document.getElementById("of-slots").value,10) || 40,
    days: document.getElementById("of-days").value.trim() || "MWF",
    time: document.getElementById("of-time").value.trim() || "08:00-09:00",
    room: document.getElementById("of-room").value.trim(),
    instructor: document.getElementById("of-instructor").value.trim()
  };
  if(!payload.code || !payload.title){ toast("Subject code and title are required.", "error"); return; }
  var offerings = db("offerings");
  if(id){
    offerings = offerings.map(function(o){ if(o.id===id){ Object.assign(o, payload); } return o; });
    toast("Offering updated.", "success");
  } else {
    payload.id = uid("off"); payload.enrolledIds = [];
    offerings.push(payload);
    toast("Offering added.", "success");
  }
  saveDb("offerings", offerings);
  closeModal(); render();
};
App.deleteOffering = function(id){
  confirmAction("Delete this subject offering?", "Students currently enrolled in it will keep their record, but it will no longer be available for new applications.", function(){
    var offerings = db("offerings").filter(function(o){return o.id!==id;});
    saveDb("offerings", offerings);
    render();
    toast("Offering deleted.");
  });
};

/* ---- admin: settings ---- */
App.saveSettings = function(ev){
  ev.preventDefault();
  if(cloudSettings) return;
  var settings = db("settings");
  settings.schoolYear = document.getElementById("st-sy").value.trim();
  settings.semester = parseInt(document.getElementById("st-sem").value,10);
  settings.enrollmentOpen = document.getElementById("st-open").checked;
  saveDb("settings", settings);
  render();
  toast("Term settings saved.", "success");
};
App.resetAllData = function(){
  confirmAction("Reset all demo data?", "This deletes every student, application, and custom curriculum change, restoring the original seed data.", function(){
    localStorage.removeItem(LS_KEYS.seeded);
    seedAll();
    S.session = null; lsSet(LS_KEYS.session, null);
    S.route = "dashboard";
    render();
    toast("Demo data has been reset.");
  });
};

/* ---- generic confirm dialog ---- */
function confirmAction(title, body, onYes){
  var html = '' +
  '<div class="modal-head"><h3>'+escapeHtml(title)+'</h3><button class="modal-close" onclick="App.closeModal()">×</button></div>' +
  '<div class="modal-body"><p class="muted">'+escapeHtml(body)+'</p></div>' +
  '<div class="modal-foot"><button class="btn btn-ghost" onclick="App.closeModal()">Cancel</button><button class="btn btn-danger" id="confirm-yes-btn">Confirm</button></div>';
  openModal(html);
  document.getElementById("confirm-yes-btn").onclick = function(){ closeModal(); onYes(); };
}

window.App = App;

/* ================================================================
   BOOT
   ================================================================ */
document.getElementById("app").textContent = "Loading enrollment settings…";
loadEnrollmentSettings().catch(function(error){
  console.warn("Using local enrollment settings.", error);
}).finally(render);

})();
