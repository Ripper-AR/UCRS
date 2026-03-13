// UCRS Authentication and Index Page Logic
(function(){
  function $(s, p=document){ return p.querySelector(s); }

  function login(role,email,password){
    const store = JSON.parse(localStorage.getItem(UCRS_DATA.LS_KEY)) || UCRS_DATA.defaultStore;
    let coll = role==='student'? store.students : role==='instructor'? store.instructors : store.admins;
    const user = coll.find(u=> u.email===email && u.password===password);
    if(!user) return null;
    const session = { id:user.id, name:user.name, email:user.email, role };
    UCRS_DATA.setSession(session);
    return session;
  }

  function attachIndex(){
    if(!location.pathname.endsWith('index.html')) return;
    // bootstrap store if empty
    if(!localStorage.getItem(UCRS_DATA.LS_KEY)) UCRS_DATA.persist(UCRS_DATA.defaultStore);

    const form = $('#loginForm');
    const role = $('#role');
    const email = $('#email');
    const password = $('#password');
    const demo = $('#demoLogin');

    demo.addEventListener('click', ()=>{
      const r = role.value;
      if(r==='student'){ email.value='alice@student.edu'; password.value='password'; }
      if(r==='instructor'){ email.value='smith@faculty.edu'; password.value='password'; }
      if(r==='admin'){ email.value='admin@university.edu'; password.value='admin'; }
    });

    form.addEventListener('submit', (e)=>{
      e.preventDefault();
      const s = login(role.value, email.value.trim(), password.value.trim());
      if(!s){ UCRS.toast('Invalid credentials','error'); return; }
      UCRS.toast('Welcome back','success');
      setTimeout(()=> location.href = s.role==='student'? 'student-dashboard.html' : s.role==='instructor' ? 'instructor-dashboard.html' : 'admin-dashboard.html', 600);
    });
  }

  function autoRedirect(){
    if(location.pathname.endsWith('index.html')){
      const s = UCRS_DATA.getSession();
      if(s){ location.href = s.role==='student'? 'student-dashboard.html' : s.role==='instructor' ? 'instructor-dashboard.html' : 'admin-dashboard.html'; }
    }
  }

  document.addEventListener('DOMContentLoaded', ()=>{ attachIndex(); autoRedirect(); });
})();