require('dotenv').config({ quiet: true });
const axios = require('axios');

const BASE = process.env.API_BASE_URL || 'http://localhost:5000';
const log = (step, ok, extra = '') =>
  console.log(`${ok ? '✅' : '❌'} ${step}${extra ? ' — ' + extra : ''}`);

(async () => {
  const stamp = Date.now();
  const email = `smoke.${stamp}@example.com`;
  const password = 'SmokePass123!';
  let failures = 0;
  const fail = (step, msg) => { console.log(`❌ ${step} — ${msg}`); failures++; };

  try {
    const reg = await axios.post(`${BASE}/api/auth/register`, {
      name: 'Smoke Test User', email, phone: '+254700123456', password
    });
    log('Register', !!reg.data.token);

    const login = await axios.post(`${BASE}/api/auth/login`, { email, password });
    const token = login.data.token;
    log('Login', !!token);

    const me = await axios.get(`${BASE}/api/auth/me`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    log('GET /me', me.data.user.email === email);

    const adminLogin = await axios.post(`${BASE}/api/auth/login`, {
      email: process.env.ADMIN_EMAIL.toLowerCase(),
      password: process.env.ADMIN_PASSWORD
    });
    const adminToken = adminLogin.data.token;
    log('Admin login', !!adminToken);

    try {
      await axios.get(`${BASE}/api/admin/students`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      fail('Student blocked from /admin', 'expected 403, got 200');
    } catch (e) {
      log('Student blocked from /admin', e.response?.status === 403);
    }

    const myCourses = await axios.get(`${BASE}/api/student/courses`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    log('My courses (empty)', myCourses.data.count === 0);

    const courses = await axios.get(`${BASE}/api/admin/courses?published=true`, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    const c2 = courses.data.courses.find((c) => c.code === 'DWA-C2');
    if (!c2) throw new Error('DWA-C2 course not found');

    const enrolled = await axios.post(`${BASE}/api/admin/enrollments`, {
      studentId: me.data.user.id,
      courseId: c2._id
    }, { headers: { Authorization: `Bearer ${adminToken}` } });
    log('Manual enroll', enrolled.status === 201);

    const content = await axios.get(`${BASE}/api/student/courses/${c2._id}`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    const lessons = content.data.modules.flatMap((m) => m.lessons);
    log('Course content fetched', lessons.length > 0, `lessons: ${lessons.length}`);

    for (const l of lessons) {
      await axios.post(`${BASE}/api/student/lessons/${l._id}/complete`, null, {
        headers: { Authorization: `Bearer ${token}` }
      });
    }
    log('All lessons marked', true);

    await new Promise((r) => setTimeout(r, 500));
    const myCerts = await axios.get(`${BASE}/api/student/certificates`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    log('Certificate auto-issued', myCerts.data.count === 1, `count: ${myCerts.data.count}`);

    if (myCerts.data.count === 1) {
      const cert = myCerts.data.certificates[0];
      const verify = await axios.get(`${BASE}/api/certificates/verify/${cert.verificationCode}`);
      log('Public verify — valid', verify.data.valid === true, `student: ${verify.data.certificate.studentName}`);

      try {
        await axios.get(`${BASE}/api/certificates/verify/DEADBEEF12345678`);
        fail('Public verify — wrong', 'expected 404, got 200');
      } catch (e) {
        log('Public verify — wrong', e.response?.status === 404);
      }
    }

    const analytics = await axios.get(`${BASE}/api/admin/analytics/overview`, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    log('Admin analytics', typeof analytics.data.summary.totalStudents === 'number',
      `students: ${analytics.data.summary.totalStudents}`);

    console.log(failures === 0 ? '\n🎉 SMOKE TEST PASSED' : `\n⚠️ SMOKE TEST HAD ${failures} FAILURE(S)`);
  } catch (err) {
    console.error('❌ Unhandled:', err.response?.data || err.message);
    process.exit(1);
  }
})();
