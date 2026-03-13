// UCRS Core App Logic and UI helpers
(function(global){
  const DAYS = ['Sun','Mon','Tue','Wed','Thu'];

  function $(sel, parent=document){ return parent.querySelector(sel); }
  function $all(sel, parent=document){ return [...parent.querySelectorAll(sel)]; }

  // Toast system
  function toast(msg, type=''){ const c = $('#toastContainer'); if(!c) return; const t = document.createElement('div'); t.className = `toast ${type}`; t.textContent = msg; c.appendChild(t); requestAnimationFrame(()=> t.classList.add('show')); setTimeout(()=>{ t.classList.remove('show'); setTimeout(()=> t.remove(), 250); }, 2500); }

  // Data helpers
  function getStore(){ return JSON.parse(localStorage.getItem(UCRS_DATA.LS_KEY)) || UCRS_DATA.defaultStore; }
  function setStore(s){ localStorage.setItem(UCRS_DATA.LS_KEY, JSON.stringify(s)); }

  function currentUser(){ return UCRS_DATA.getSession(); }
  function requireRole(role){ const s=currentUser(); if(!s || s.role!==role){ location.href = 'index.html'; } }

  function roleHome(role){
    return role==='student' ? 'student-dashboard.html' : role==='instructor' ? 'instructor-dashboard.html' : 'admin-dashboard.html';
  }

  function logout(){ UCRS_DATA.setSession(null); location.href='index.html'; }

  // Registration logic
  function isTimeOverlap(aStart, aEnd, bStart, bEnd){ return !(aEnd <= bStart || bEnd <= aStart); }
  function parseTime(t){ const [h,m] = t.split(':').map(Number); return h + m/60; }

  function checkConflict(student, course, store){
    const enrolled = student.enrollments.map(id=> store.courses.find(c=>c.id===id)).filter(Boolean);
    for(const c of enrolled){
      for(const s1 of c.schedule){
        for(const s2 of course.schedule){
          if(s1.day===s2.day){
            if(isTimeOverlap(parseTime(s1.start), parseTime(s1.end), parseTime(s2.start), parseTime(s2.end))){
              return `Time conflict with ${c.id} (${s1.day} ${s1.start}-${s1.end})`;
            }
          }
        }
      }
    }
    return null;
  }

  function enroll(studentId, courseId){
    const store = getStore();
    const student = store.students.find(s=>s.id===studentId);
    const course = store.courses.find(c=>c.id===courseId);
    if(!student || !course) return {ok:false, error:'Invalid student or course'};
    if(student.enrollments.includes(courseId)) return {ok:false, error:'Already enrolled'};
    // queue request for admin approval; prevent duplicate requests
    store.pendingRegistrations = store.pendingRegistrations || [];
    if(store.pendingRegistrations.some(r=> r.studentId===studentId && r.courseId===courseId && r.status==='pending')){
      return {ok:false, error:'Already requested'};
    }
    store.pendingRegistrations.push({ id:`req_${Date.now()}`, studentId, courseId, status:'pending', requestedAt: new Date().toISOString() });
    setStore(store);
    return {ok:true, pending:true};
  }

  function drop(studentId, courseId){
    const store = getStore();
    const student = store.students.find(s=>s.id===studentId);
    const course = store.courses.find(c=>c.id===courseId);
    if(!student || !course) return {ok:false, error:'Invalid student or course'};
    const idx = student.enrollments.indexOf(courseId);
    if(idx === -1) return {ok:false, error:'Not enrolled'};
    student.enrollments.splice(idx,1);
    course.enrolled = Math.max(0, course.enrolled - 1);
    setStore(store);
    return {ok:true};
  }

  // Rendering helpers
  function seatBadge(course){
    const left = course.capacity - course.enrolled;
    let cls='ok', text=`${left} seats left`;
    if(left <= 0){ cls='full'; text='Full'; }
    else if(left <= 3){ cls='low'; }
    return `<span class="badge seats ${cls}">${text}</span>`;
  }

  function renderCourseCard(course, actionsHtml=''){
    const staff = [];
    if(course.staff && course.staff.lecture && course.staff.lecture.name){
      const role = course.staff.lecture.role || 'Lecture';
      staff.push(`${course.staff.lecture.name} (${role})`);
    }
    if(course.staff && course.staff.section && course.staff.section.name){
      const role = course.staff.section.role || 'Section';
      staff.push(`${course.staff.section.name} (${role})`);
    }
    if(staff.length===0 && course.instructor){
      staff.push(course.instructor);
    }
    return `
      <div class="course-card" data-id="${course.id}">
        <h4 class="course-title">${course.id} — ${course.name}</h4>
        <div class="badges">
          <span class="badge">${course.department}</span>
          <span class="badge">${course.credits} cr</span>
          ${staff.map(n=>`<span class="badge">${n}</span>`).join('')}
          ${seatBadge(course)}
        </div>
        <div class="muted">${course.schedule.map(s=>`${s.day} ${s.start}–${s.end}`).join(', ')} • Room ${course.room}</div>
        <div class="actions">${actionsHtml}</div>
      </div>`;
  }

  function renderStudentDashboard(){
    const s = currentUser();
    requireRole('student');
    $('#userName').textContent = s.name;
    const store = getStore();
    const me = store.students.find(x=>x.id===s.id) || {enrollments:[]};
    const enrolled = me.enrollments.map(id=> store.courses.find(c=>c.id===id)).filter(Boolean);
    $('#enrolledCount').textContent = enrolled.length;
    $('#creditHours').textContent = enrolled.reduce((a,c)=>a+c.credits,0);
    $('#upcomingClass').textContent = enrolled[0] ? `${enrolled[0].id} ${enrolled[0].schedule[0].day} ${enrolled[0].schedule[0].start}` : '—';

    const list = $('#enrolledList');
    const pendingReqs = (getStore().pendingRegistrations||[]).filter(r=> r.studentId===s.id && r.status==='pending');
    const pendingCards = pendingReqs.map(r=>{
      const c = store.courses.find(x=>x.id===r.courseId);
      return c? renderCourseCard(c, `<button class="btn" disabled>Pending approval</button>`):'';
    }).join('');
    list.innerHTML = enrolled.map(c=> renderCourseCard(c, `<button class="btn" data-drop="${c.id}">Drop</button>`)).join('') + pendingCards;
    list.addEventListener('click', (e)=>{
      const id = e.target.getAttribute('data-drop');
      if(id){
        const res = drop(s.id, id);
        if(res.ok){ toast('Course dropped','success'); renderStudentDashboard(); }
        else toast(res.error,'error');
      }
    }, {once:true});
  }

  function renderCatalog(){
    const s = currentUser(); requireRole('student'); $('#userName').textContent = s.name;
    const store = getStore();
    const grid = $('#courseGrid');
    const search = $('#searchInput');
    const dept = $('#deptFilter');

    // fill departments
    dept.innerHTML = `<option value="">All Departments</option>` + store.departments.map(d=>`<option value="${d}">${d}</option>`).join('');

    function apply(){
      const q = search.value.trim().toLowerCase();
      const d = dept.value;
      const my = store.students.find(x=>x.id===s.id) || {enrollments:[]};
      const items = store.courses.filter(c=>
        (!d || c.department===d) &&
        (!q || [c.id,c.name,c.instructor,c.room,(c.staff?.lecture?.name||''),(c.staff?.lecture?.role||''),(c.staff?.section?.name||''),(c.staff?.section?.role||'')].join(' ').toLowerCase().includes(q))
      );
      grid.innerHTML = items.map(c=>{
        const enrolled = my.enrollments.includes(c.id);
        const isPending = (store.pendingRegistrations||[]).some(r=> r.studentId===s.id && r.courseId===c.id && r.status==='pending');
        const btnLabel = enrolled ? 'Enrolled' : isPending ? 'Pending' : 'Register';
        const disabled = (enrolled || isPending) ? 'disabled' : '';
        return renderCourseCard(c, `<button class="btn primary" data-reg="${c.id}" ${disabled}>${btnLabel}</button>`);
      }).join('');
    }
    apply();

    search.addEventListener('input', apply);
    dept.addEventListener('change', apply);

    grid.addEventListener('click', (e)=>{
      const id = e.target.getAttribute('data-reg');
      if(id){
        const res = enroll(s.id, id);
        if(res.ok){ toast('Registered successfully','success'); apply(); }
        else toast(res.error,'error');
      }
    });
  }

  // Timetable render
  function timeToRow(t){ const h = parseInt(t.split(':')[0],10); const m = parseInt(t.split(':')[1],10); return (h-8)*2 + (m>=30?1:0); }
  function rowToTime(r){ const h = 8 + Math.floor(r/2); const m = r%2?30:0; return `${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}`; }

  function renderSchedule(){
    const s = currentUser(); requireRole('student'); $('#userName').textContent = s.name;
    const store = getStore();
    const me = store.students.find(x=>x.id===s.id) || {enrollments:[]};
    const courses = me.enrollments.map(id=> store.courses.find(c=>c.id===id)).filter(Boolean);

    const grid = $('#timetable');
    const rows = 20; // 8:00–18:00 in 30-min slots
    grid.innerHTML = '';

    // header row
    grid.appendChild(cell('','header'));
    DAYS.forEach(d=> grid.appendChild(cell(d,'header')));

    for(let r=0;r<rows;r++){
      const label = r%2===0 ? rowToTime(r) : '';
      grid.appendChild(cell(label,'header'));
      for(let d=0; d<5; d++){
        const c = cell('', 'slot'); c.dataset.day = DAYS[d]; c.dataset.row = r; grid.appendChild(c);
      }
    }

    const colors = ['#2E75B6','#1F3864','#5a8fc7','#274c77','#3e6ea1'];
    let ci = 0;
    courses.forEach(course=>{
      course.schedule.forEach(sch=>{
        const dayIdx = DAYS.indexOf(sch.day);
        if(dayIdx === -1) return;
        const start = timeToRow(sch.start);
        const end = timeToRow(sch.end);
        const height = (end-start+1)*48 - 12; // approx
        const colCells = $all(`.slot[data-day="${sch.day}"]`);
        const target = colCells[start];
        if(target){
          const b = document.createElement('div');
          b.className='block';
          // position inside the starting slot and span visually across following rows
          b.style.top = '6px';
          b.style.left = '6px';
          b.style.right = '6px';
          b.style.height = `${(end-start)*48 - 12}px`;
          const color = colors[ci++ % colors.length];
          b.style.background = color;
          b.textContent = `${course.id} ${sch.start}–${sch.end}`;
          target.appendChild(b);
        }
      });
    });

    function cell(content, cls='cell'){ const div=document.createElement('div'); div.className=`cell ${cls}`; div.innerHTML=content; return div; }
  }

  // Instructor
  function renderInstructor(){
    const s = currentUser(); requireRole('instructor'); $('#userName').textContent = s.name;
    const store = getStore();
    const me = store.instructors.find(x=>x.id===s.id) || {courses:[]};
    const courses = me.courses.map(id=> store.courses.find(c=>c.id===id)).filter(Boolean);

    $('#assignedCourses').innerHTML = courses.map(c=> renderCourseCard(c)).join('');

    const rosters = $('#rosters');
    rosters.innerHTML = '';
    courses.forEach(course=>{
      const students = store.students.filter(st=> st.enrollments.includes(course.id));
      const table = document.createElement('div');
      table.className='table';
      table.innerHTML = `
        <h4>${course.id} — ${course.name}</h4>
        <table>
          <thead><tr><th>Student</th><th>Email</th><th>Status</th></tr></thead>
          <tbody>
            ${students.map(s=>`<tr><td>${s.name}</td><td>${s.email}</td><td>${s.status}</td></tr>`).join('')}
          </tbody>
        </table>`;
      rosters.appendChild(table);
    });
  }

  // Admin
  function renderAdmin(){
    const s = currentUser(); requireRole('admin'); $('#userName').textContent = s.name;
    const store = getStore();

    // tabs
    const tabs = $all('.tab');
    const panels = $all('.tabpanel');
    tabs.forEach(t=> t.addEventListener('click', ()=>{
      tabs.forEach(x=>x.classList.remove('active'));
      panels.forEach(p=>p.classList.remove('active'));
      t.classList.add('active');
      $('#tab-'+t.dataset.tab).classList.add('active');
      if(t.dataset.tab==='reports') drawChart();
      if(t.dataset.tab==='students') renderPending();
    }));

    // course table
    function renderCourseTable(){
      const table = document.createElement('div');
      table.className='table';
      table.innerHTML = `
        <table>
          <thead>
            <tr><th>ID</th><th>Name</th><th>Dept</th><th>Credits</th><th>Staff</th><th>Cap</th><th>Enrolled</th><th>Schedule</th><th>Room</th><th></th></tr>
          </thead>
          <tbody>
            ${store.courses.map(c=>`
              <tr data-id="${c.id}">
                <td>${c.id}</td>
                <td>${c.name}</td>
                <td>${c.department}</td>
                <td>${c.credits}</td>
                <td>${(c.staff ? [ (c.staff.lecture && c.staff.lecture.name ? `${c.staff.lecture.name} (${c.staff.lecture.role||''})` : ''), (c.staff.section && c.staff.section.name ? `${c.staff.section.name} (${c.staff.section.role||''})` : '') ].filter(Boolean).join(' / ') : (c.instructor||''))}</td>
                <td>${c.capacity}</td>
                <td>${c.enrolled}</td>
                <td>${c.schedule.map(s=>`${s.day} ${s.start}–${s.end}`).join(', ')}</td>
                <td>${c.room}</td>
                <td class="row-actions">
                  <button class="btn small" data-edit="${c.id}">Edit</button>
                  <button class="btn small danger" data-del="${c.id}">Delete</button>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>`;
      $('#adminCourseTable').innerHTML='';
      $('#adminCourseTable').appendChild(table);
    }
    renderCourseTable();

    // student table
    function renderStudentTable(){
      const table = document.createElement('div');
      table.className='table';
      table.innerHTML = `
        <table>
          <thead><tr><th>ID</th><th>Name</th><th>Email</th><th>Status</th><th>Enrollments</th><th></th></tr></thead>
          <tbody>
            ${store.students.map(st=>`
              <tr data-id="${st.id}">
                <td>${st.id}</td>
                <td>${st.name}</td>
                <td>${st.email}</td>
                <td>${st.status}</td>
                <td>${st.enrollments.length}</td>
                <td class="row-actions">
                  <button class="btn small" data-suspend="${st.id}">${st.status==='active'?'Suspend':'Activate'}</button>
                  <button class="btn small danger" data-del-stu="${st.id}">Delete</button>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>`;
      $('#adminStudentTable').innerHTML='';
      $('#adminStudentTable').appendChild(table);
    }
    renderStudentTable();

    // Pending approvals under Students tab
    function renderPending(){
      const cont = document.getElementById('tab-students');
      if(!cont) return;
      let box = cont.querySelector('#pendingBox');
      if(!box){
        box = document.createElement('div');
        box.id = 'pendingBox';
        box.className = 'card';
        box.style.marginTop = '10px';
        cont.appendChild(box);
      }
      const st = getStore();
      const rows = (st.pendingRegistrations||[]).filter(r=> r.status==='pending').map(r=>{
        const stu = st.students.find(s=>s.id===r.studentId);
        const c = st.courses.find(x=>x.id===r.courseId);
        const when = r.requestedAt ? new Date(r.requestedAt).toLocaleString() : '';
        return `<tr data-req="${r.id}"><td>${stu?.id||r.studentId}</td><td>${stu?.name||''}</td><td>${c?.id||r.courseId}</td><td>${c?.name||''}</td><td>${when}</td><td class="row-actions"><button class="btn small" data-approve="${r.id}">Approve</button><button class="btn small danger" data-reject="${r.id}">Reject</button></td></tr>`;
      }).join('');
      box.innerHTML = `
        <h4 class="card-title">Pending Registrations</h4>
        <div class="table"><table>
          <thead><tr><th>Student ID</th><th>Name</th><th>Course ID</th><th>Course</th><th>Requested</th><th></th></tr></thead>
          <tbody>${rows||''}</tbody>
        </table></div>`;

      box.onclick = (e)=>{
        const approve = e.target.getAttribute('data-approve');
        const reject = e.target.getAttribute('data-reject');
        const st2 = getStore();
        if(approve){
          const req = st2.pendingRegistrations.find(x=>x.id===approve);
          if(req){
            const student = st2.students.find(s=>s.id===req.studentId);
            const course = st2.courses.find(c=>c.id===req.courseId);
            if(!student || !course){ toast('Invalid request','error'); return; }
            if(student.enrollments.includes(course.id)) { req.status='approved'; setStore(st2); renderPending(); toast('Already enrolled','success'); return; }
            if(course.enrolled >= course.capacity){ toast('Course is full','error'); return; }
            // conflict check
            const conflict = (function(){
              const enrolled = student.enrollments.map(id=> st2.courses.find(c=>c.id===id)).filter(Boolean);
              for(const c of enrolled){
                for(const s1 of c.schedule){ for(const s2 of course.schedule){ if(s1.day===s2.day){ const pt=(t)=>{const [h,m]=t.split(':').map(Number);return h+m/60}; const ov=!(pt(s1.end)<=pt(s2.start)||pt(s2.end)<=pt(s1.start)); if(ov) return `Time conflict with ${c.id}`; } } }
              }
              return null;
            })();
            if(conflict){ toast(conflict,'error'); return; }
            student.enrollments.push(course.id);
            course.enrolled += 1;
            req.status='approved';
            setStore(st2);
            renderStudentTable();
            renderPending();
            toast('Registration approved','success');
          }
        }
        if(reject){
          const i = st2.pendingRegistrations.findIndex(x=>x.id===reject);
          if(i>-1){ st2.pendingRegistrations[i].status='rejected'; setStore(st2); renderPending(); toast('Registration rejected','success'); }
        }
      };
    }
    // initial populate pending when entering admin
    renderPending();

    // Modal helpers
    const modal = $('#modal');
    const courseForm = $('#courseForm');
    // Students toolbar and add-student modal
    (function(){
      const panel = $('#tab-students');
      if(!panel) return;
      let bar = panel.querySelector('.toolbar');
      const tableWrap = $('#adminStudentTable');
      if(!bar){
        bar = document.createElement('div');
        bar.className = 'toolbar';
        panel.insertBefore(bar, tableWrap);
      }
      let btn = panel.querySelector('#addStudentBtn');
      if(!btn){
        btn = document.createElement('button');
        btn.id = 'addStudentBtn';
        btn.className = 'btn primary';
        btn.textContent = '＋ Add Student';
        bar.appendChild(btn);
      }
      function emailFromName(name, existing){
        const parts = (name||'').toLowerCase().replace(/[^a-z\s]/g,'').trim().split(/\s+/).filter(Boolean);
        const base = parts.length>1 ? `${parts[0]}.${parts[parts.length-1]}` : (parts[0]||'student');
        let email = `${base}@student.edu`;
        let i=1;
        const set = new Set(existing.map(e=> e.toLowerCase()));
        while(set.has(email)){
          email = `${base}${i}@student.edu`; i++;
        }
        return email;
      }
      btn.addEventListener('click', ()=>{
        const st = getStore();
        const nextIdNum = Math.max(0, ...st.students.map(s=> parseInt(String(s.id||'').replace(/\D/g,''),10) || 0)) + 1;
        const suggestedId = `s${nextIdNum}`;
        const suggestedEmail = emailFromName('New Student', st.students.map(x=>x.email));
        openModal('Add Student', `
          <label><span>Student ID</span><input name="sid" value="${suggestedId}" required></label>
          <label><span>Full Name</span><input name="name" value="" required></label>
          <label><span>Email</span><input name="email" value="${suggestedEmail}" required></label>
          <label><span>Password</span><input name="password" value="password" required></label>
          <label><span>Status</span>
            <select name="status"><option selected>active</option><option>suspended</option></select>
          </label>
        `);
        const nameInput = courseForm.querySelector('input[name="name"]');
        const emailInput = courseForm.querySelector('input[name="email"]');
        if(nameInput && emailInput){
          nameInput.addEventListener('input', ()=>{
            const s2 = getStore();
            emailInput.value = emailFromName(nameInput.value, s2.students.map(x=>x.email));
          });
        }
        $('#modalSave').onclick = (e)=>{
          e.preventDefault();
          const form = new FormData(courseForm);
          const f = Object.fromEntries(form.entries());
          const store2 = getStore();
          if(!f.sid || !f.name || !f.email){ return toast('Please fill required fields','error'); }
          if(store2.students.some(x=> x.id===f.sid)) return toast('Student ID already exists','error');
          if(store2.students.some(x=> (x.email||'').toLowerCase()===String(f.email||'').toLowerCase())) return toast('Email already exists','error');
          const newS = { id:f.sid, name:f.name, email:f.email, password:f.password||'password', status:f.status||'active', enrollments: [] };
          store2.students.push(newS);
          setStore(store2);
          toast('Student added','success');
          renderStudentTable();
          closeModal();
        };
      });
    })();
    function openModal(title, contentHTML){ $('#modalTitle').textContent = title; courseForm.innerHTML = contentHTML; modal.classList.remove('hidden'); }
    function closeModal(){ modal.classList.add('hidden'); }

    $('#modalClose').onclick = closeModal;
    $('#modalCancel').onclick = (e)=>{ e.preventDefault(); closeModal(); };

    function courseFormHTML(c){
      const s = c?.schedule?.[0] || {day:'Sun', start:'10:00', end:'11:00'};
      return `
        <label><span>ID</span><input name="id" value="${c?.id||''}" ${c? 'readonly':''} required></label>
        <label><span>Name</span><input name="name" value="${c?.name||''}" required></label>
        <label><span>Department</span>
          <select name="department">${getStore().departments.map(d=>`<option ${c?.department===d?'selected':''}>${d}</option>`).join('')}</select>
        </label>
        <label><span>Credits</span><input type="number" min="1" max="5" name="credits" value="${c?.credits||3}" required></label>
        <div class="card" style="padding:12px;">
          <div style="font-weight:700;color:#274c77;margin-bottom:6px">Staff</div>
          <div style="display:grid;grid-template-columns:repeat(2,1fr);gap:10px">
            <label><span>Lecture Name</span><input name="lectureName" value="${c?.staff?.lecture?.name||c?.instructor||''}"></label>
            <label><span>Lecture Role</span>
              <select name="lectureRole">${['Professor','Engineer','Teacher'].map(r=>`<option ${ (c?.staff?.lecture?.role||'Professor')===r?'selected':''}>${r}</option>`).join('')}</select>
            </label>
            <label><span>Section Name</span><input name="sectionName" value="${c?.staff?.section?.name||''}"></label>
            <label><span>Section Role</span>
              <select name="sectionRole">${['Engineer','Teacher','Professor'].map(r=>`<option ${ (c?.staff?.section?.role||'')===r?'selected':''}>${r}</option>`).join('')}</select>
            </label>
          </div>
        </div>
        <label><span>Capacity</span><input type="number" min="1" name="capacity" value="${c?.capacity||20}" required></label>
        <label><span>Room</span><input name="room" value="${c?.room||''}" required></label>
        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px">
          <label><span>Day</span>
            <select name="day">${['Sun','Mon','Tue','Wed','Thu'].map(d=>`<option ${s.day===d?'selected':''}>${d}</option>`).join('')}</select>
          </label>
          <label><span>Start</span><input type="time" name="start" value="${s.start}"></label>
          <label><span>End</span><input type="time" name="end" value="${s.end}"></label>
        </div>`;
    }

    $('#addCourseBtn').onclick = ()=>{
      openModal('Add Course', courseFormHTML());
      $('#modalSave').onclick = (e)=>{
        e.preventDefault();
        const form = new FormData(courseForm);
        const c = Object.fromEntries(form.entries());
        const store2 = getStore();
        if(store2.courses.find(x=>x.id===c.id)) return toast('Course ID already exists','error');
        const staff = {};
        if(c.lectureName) staff.lecture = { name:c.lectureName, role:c.lectureRole||'Professor' };
        if(c.sectionName) staff.section = { name:c.sectionName, role:c.sectionRole||'Engineer' };
        const newC = { id:c.id, name:c.name, department:c.department, credits:Number(c.credits), instructor:(c.lectureName||''), capacity:Number(c.capacity), enrolled:0, schedule:[{day:c.day, start:c.start, end:c.end}], room:c.room, staff };
        store2.courses.push(newC); setStore(store2); toast('Course added','success'); renderCourseTable(); closeModal();
      };
    };

    // edit/delete actions
    $('#adminCourseTable').addEventListener('click', (e)=>{
      const id = e.target.getAttribute('data-edit');
      const del = e.target.getAttribute('data-del');
      if(id){
        const c = getStore().courses.find(x=>x.id===id);
        openModal('Edit Course', courseFormHTML(c));
        $('#modalSave').onclick = (ev)=>{
          ev.preventDefault();
          const form = new FormData(courseForm);
          const f = Object.fromEntries(form.entries());
          const store2 = getStore();
          const idx = store2.courses.findIndex(x=>x.id===id);
          const staff = {};
          if(f.lectureName) staff.lecture = { name:f.lectureName, role:f.lectureRole||'Professor' };
          if(f.sectionName) staff.section = { name:f.sectionName, role:f.sectionRole||'Engineer' };
          store2.courses[idx] = { ...store2.courses[idx], name:f.name, department:f.department, credits:Number(f.credits), instructor:(f.lectureName||''), capacity:Number(f.capacity), room:f.room, schedule:[{day:f.day,start:f.start,end:f.end}], staff };
          setStore(store2); toast('Course updated','success'); renderCourseTable(); closeModal();
        };
      }
      if(del){
        openConfirm(`Delete course ${del}?`, ()=>{
          const store2 = getStore();
          const i = store2.courses.findIndex(x=>x.id===del);
          if(i>-1) store2.courses.splice(i,1);
          // remove from student enrollments
          store2.students.forEach(st=> st.enrollments = st.enrollments.filter(cid=> cid!==del));
          setStore(store2); toast('Course deleted','success'); renderCourseTable(); closeConfirm();
        });
      }
    });

    // students actions
    $('#adminStudentTable').addEventListener('click', (e)=>{
      const sid = e.target.getAttribute('data-suspend');
      const del = e.target.getAttribute('data-del-stu');
      if(sid){
        const store2 = getStore();
        const st = store2.students.find(x=>x.id===sid);
        st.status = st.status==='active' ? 'suspended':'active';
        setStore(store2); renderStudentTable(); toast('Status updated','success');
      }
      if(del){
        openConfirm(`Delete student ${del}?`, ()=>{
          const store2 = getStore();
          const i = store2.students.findIndex(x=>x.id===del);
          if(i>-1) store2.students.splice(i,1);
          setStore(store2); toast('Student deleted','success'); renderStudentTable(); closeConfirm();
        });
      }
    });

    // reports
    function drawChart(){
      const canvas = $('#enrollmentChart');
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0,0,canvas.width,canvas.height);
      const byDept = {};
      store.courses.forEach(c=>{ byDept[c.department] = (byDept[c.department]||0) + c.enrolled; });
      const labels = Object.keys(byDept);
      const values = labels.map(k=> byDept[k]);
      const max = Math.max(10, ...values);
      const padL = 50, padB = 40, w = canvas.width - padL - 20, h = canvas.height - padB - 20;

      // axes
      ctx.strokeStyle = '#274c77'; ctx.lineWidth=2; ctx.beginPath(); ctx.moveTo(padL,10); ctx.lineTo(padL,10+h); ctx.lineTo(padL+w,10+h); ctx.stroke();
      // bars
      const barW = w / (values.length*1.5);
      values.forEach((v,i)=>{
        const x = padL + 20 + i*barW*1.5;
        const y = 10+h - (v/max)*h;
        const bh = (v/max)*h;
        ctx.fillStyle = ['#2E75B6','#1F3864','#5a8fc7','#274c77','#3e6ea1'][i%5];
        ctx.fillRect(x, y, barW, bh);
        ctx.fillStyle = '#274c77'; ctx.font = '12px sans-serif'; ctx.fillText(labels[i], x, 15+h+16);
        ctx.fillText(String(v), x, y-6);
      });
    }
  }

  // Auth + routing helpers per page
  function common(){
    const session = currentUser();
    const logoutBtn = $('#logoutBtn'); if(logoutBtn) logoutBtn.onclick = logout;
    // inject a header logout if missing
    const ui = $('.topbar .user-info');
    if(ui && !ui.querySelector('[data-injected-logout]')){
      const b = document.createElement('button');
      b.className = 'btn small';
      b.textContent = '⎋ Logout';
      b.setAttribute('data-injected-logout','1');
      b.addEventListener('click', logout);
      ui.appendChild(b);
    }

    // role-based sidebar safety: ensure only allowed links are visible
    const side = $('.sidebar');
    if(side && session){
      const role = side.getAttribute('data-role');
      if(role !== session.role){ location.href = roleHome(session.role); }
      // active highlight relies on class in markup
    }
  }

  function initPage(role){
    common();
    if(location.pathname.endsWith('student-dashboard.html')) renderStudentDashboard();
    if(location.pathname.endsWith('course-catalog.html')) renderCatalog();
    if(location.pathname.endsWith('my-schedule.html')) renderSchedule();
    if(location.pathname.endsWith('instructor-dashboard.html')) renderInstructor();
    if(location.pathname.endsWith('admin-dashboard.html')) renderAdmin();
  }

  // Confirm dialog
  function openConfirm(message, onOk){
    const m = $('#confirm'); $('#confirmMessage').textContent = message; m.classList.remove('hidden');
    $('#confirmOk').onclick = ()=> onOk && onOk();
    const close = ()=> m.classList.add('hidden');
    $('#confirmCancel').onclick = close; $('#confirmClose').onclick = close;
    return { close };
  }
  function closeConfirm(){ const m = $('#confirm'); if(m) m.classList.add('hidden'); }

  // Expose
  global.UCRS = { initPage, toast, enroll, drop };
})(window);