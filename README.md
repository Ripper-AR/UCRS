# UCRS - University Course Registration System

UCRS is a front-end-only University Course Registration System demo built with HTML, CSS, and vanilla JavaScript. It supports student, instructor, and admin roles with mock data stored in the browser using localStorage.

**Features**
- Role-based login with session persistence
- Student dashboard with enrollment stats and drop actions
- Course catalog with search, department filter, seat availability badges, and registration requests
- Weekly timetable view for enrolled courses
- Instructor dashboard with assigned courses and student rosters
- Admin dashboard to manage courses, manage students, approve/reject registrations, and view enrollment reports
- Toast notifications, modal forms, and confirm dialogs

**Pages**
- `index.html` - Login screen
- `student-dashboard.html` - Student overview
- `course-catalog.html` - Student catalog and registration requests
- `my-schedule.html` - Student timetable
- `instructor-dashboard.html` - Instructor overview and rosters
- `admin-dashboard.html` - Admin management and reports

**Tech Stack**
- HTML, CSS, and vanilla JavaScript
- Browser localStorage for persistence
- No build tools or backend services required

**Getting Started**
1. Open `index.html` directly in a browser.
2. If your browser blocks localStorage or file access, run a simple static server from the `ucrs` folder:




**Demo Accounts**
- Student: `alice@student.edu` / `password`
- Instructor: `smith@faculty.edu` / `password`
- Admin: `admin@university.edu` / `admin`

The "Demo Login" button on the login page will auto-fill credentials for the selected role.

**Data and Persistence**
- Data lives in localStorage under the keys `ucrs_store_v1` and `ucrs_session_v1`.
- To reset the app, clear those keys in your browser storage.
- Default data (students, instructors, courses, departments) is defined in `js/data.js`.

**Notes**
- This is a front-end prototype with mock data only.
- Registration requests require admin approval; approvals check for capacity and time conflicts.

**Customization**
- Update branding and layout in `css/style.css`.
- Edit or extend mock data in `js/data.js`.
