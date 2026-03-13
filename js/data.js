// UCRS Mock Data and Persistence Helpers
(function(global){
  const store = {
    students: [
      { id: 's1', name: 'Alice Johnson', email: 'alice@student.edu', password: 'password', status: 'active', enrollments: [] },
      { id: 's2', name: 'Brian Lee', email: 'brian@student.edu', password: 'password', status: 'active', enrollments: [] },
      { id: 's3', name: 'Carla Gomez', email: 'carla@student.edu', password: 'password', status: 'active', enrollments: [] }
    ],
    instructors: [
      { id: 'i1', name: 'Dr. Smith', email: 'smith@faculty.edu', password: 'password', courses: ['CS101','CS305'] },
      { id: 'i2', name: 'Prof. Miller', email: 'miller@faculty.edu', password: 'password', courses: ['MATH201','BUS210'] }
    ],
    admins: [
      { id: 'a1', name: 'Registrar Admin', email: 'admin@university.edu', password: 'admin' }
    ],
    departments: ['CS','Math','Business','Engineering'],
    courses: [
      { id:'CS101', name:'Intro to Computer Science', department:'CS', credits:3, instructor:'Dr. Smith', capacity:30, enrolled:18, schedule:[{day:'Sun', start:'10:00', end:'11:30'}], room:'CS-101', staff:{ lecture:{ role:'Professor', name:'Dr. Smith' } } },
      { id:'CS202', name:'Data Structures', department:'CS', credits:3, instructor:'Dr. Smith', capacity:28, enrolled:26, schedule:[{day:'Tue', start:'12:00', end:'13:30'}], room:'CS-202', staff:{ lecture:{ role:'Professor', name:'Dr. Smith' } } },
      // Updated example to demonstrate lecture + section instructors on the same course
      { id:'CS305', name:'Software Engineering', department:'CS', credits:4, instructor:'Dr. Amr', capacity:24, enrolled:22, schedule:[{day:'Thu', start:'09:00', end:'11:00'}], room:'CS-305', staff:{ lecture:{ role:'Professor', name:'Dr. Amr' }, section:{ role:'Engineer', name:'Yousra' } } },
      { id:'MATH201', name:'Calculus II', department:'Math', credits:4, instructor:'Prof. Miller', capacity:32, enrolled:30, schedule:[{day:'Mon', start:'10:00', end:'11:30'}], room:'M-201', staff:{ lecture:{ role:'Professor', name:'Prof. Miller' } } },
      { id:'MATH310', name:'Linear Algebra', department:'Math', credits:3, instructor:'Prof. Miller', capacity:30, enrolled:12, schedule:[{day:'Wed', start:'14:00', end:'15:30'}], room:'M-310', staff:{ lecture:{ role:'Professor', name:'Prof. Miller' } } },
      { id:'BUS210', name:'Principles of Management', department:'Business', credits:3, instructor:'Prof. Miller', capacity:40, enrolled:37, schedule:[{day:'Tue', start:'09:00', end:'10:30'}], room:'B-210', staff:{ lecture:{ role:'Teacher', name:'Prof. Miller' } } },
      { id:'BUS330', name:'Marketing Strategies', department:'Business', credits:3, instructor:'Guest', capacity:35, enrolled:20, schedule:[{day:'Thu', start:'13:00', end:'14:30'}], room:'B-330', staff:{ lecture:{ role:'Teacher', name:'Guest' } } },
      { id:'ENGR110', name:'Intro to Engineering', department:'Engineering', credits:2, instructor:'Dr. Allen', capacity:25, enrolled:25, schedule:[{day:'Sun', start:'08:00', end:'09:30'}], room:'E-110', staff:{ lecture:{ role:'Engineer', name:'Dr. Allen' } } },
      { id:'ENGR220', name:'Statics', department:'Engineering', credits:3, instructor:'Dr. Allen', capacity:25, enrolled:19, schedule:[{day:'Wed', start:'10:00', end:'11:30'}], room:'E-220', staff:{ lecture:{ role:'Engineer', name:'Dr. Allen' } } },
      { id:'ENGR330', name:'Thermodynamics', department:'Engineering', credits:3, instructor:'Dr. Allen', capacity:25, enrolled:8, schedule:[{day:'Mon', start:'15:00', end:'16:30'}], room:'E-330', staff:{ lecture:{ role:'Engineer', name:'Dr. Allen' } } }
    ],
    pendingRegistrations: []
  };

  const LS_KEY = 'ucrs_store_v1';
  const SESSION_KEY = 'ucrs_session_v1';

  function load(){
    try{
      const raw = localStorage.getItem(LS_KEY);
      if(raw){
        const parsed = JSON.parse(raw);
        // ensure enrollments exist for all students
        store.students.forEach(s=>{ if(!parsed.students.find(p=>p.id===s.id)) parsed.students.push(s); });
        if(!parsed.pendingRegistrations) parsed.pendingRegistrations = [];
        return parsed;
      }
    }catch(e){ console.warn('Failed to load store', e); }
    persist();
    return JSON.parse(JSON.stringify(store));
  }
  function persist(data){ localStorage.setItem(LS_KEY, JSON.stringify(data||store)); }

  function getSession(){
    try{ return JSON.parse(localStorage.getItem(SESSION_KEY)||'null'); }catch{ return null }
  }
  function setSession(s){ if(!s) localStorage.removeItem(SESSION_KEY); else localStorage.setItem(SESSION_KEY, JSON.stringify(s)); }

  global.UCRS_DATA = { defaultStore: store, load, persist, getSession, setSession, LS_KEY, SESSION_KEY };
})(window);