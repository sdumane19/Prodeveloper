import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import {
  closeAuthStore,
  createSession,
  createMobileSession,
  findMobileSession,
  deleteMobileSession,
  deleteSession,
  deleteUserProject,
  findSession,
  initializeAuthStore,
  listUserProjects,
  loginAccount,
  registerAccount,
  saveUserProject
} from './auth-store.mjs';

test('PostgreSQL account, session and project ownership integration', {
  skip: !process.env.DATABASE_URL
}, async () => {
  await initializeAuthStore();
  const email = `ci-${randomUUID()}@example.com`;
  const password = 'CI-only-Password-123!';
  let sessionToken = '';
  let mobileToken = '';
  let projectId = '';

  try {
    const user = await registerAccount(email, password);
    assert.ok(user.id);
    assert.equal(user.email, email);

    const loggedIn = await loginAccount(email.toUpperCase(), password);
    assert.equal(loggedIn.id, user.id);
    assert.equal(await loginAccount(email, 'incorrect-password'), null);

    const session = await createSession(user.id);
    sessionToken = session.token;
    assert.equal((await findSession(sessionToken)).id, user.id);

    const mobileSession = await createMobileSession(user.id);
    mobileToken = mobileSession.token;
    assert.equal((await findMobileSession(mobileToken)).id, user.id);
    assert.equal(await findMobileSession('invalid-token'), null);
    await deleteMobileSession(mobileToken);
    mobileToken = '';
    assert.equal(await findMobileSession(mobileSession.token), null);

    const saved = await saveUserProject(user.id, {
      name: 'CI integration project',
      kind: '2D Game',
      prompt: 'Temporary database integration test'
    });
    projectId = saved.id;
    assert.equal(saved.project.name, 'CI integration project');

    const projects = await listUserProjects(user.id);
    assert.ok(projects.some(project => project.id === projectId));

    await assert.rejects(
      saveUserProject(randomUUID(), { cloudId: projectId, name: 'Attempted takeover' }),
      error => error.message === 'PROJECT_NOT_FOUND'
    );

    assert.equal(await deleteUserProject(user.id, projectId), true);
    projectId = '';
    await deleteSession(sessionToken);
    sessionToken = '';
    assert.equal(await findSession(session.token), null);
  } finally {
    if (projectId) {
      // Project cleanup is scoped to the owning account in the assertions above.
      await deleteUserProject((await loginAccount(email, password))?.id, projectId).catch(() => {});
    }
    if (sessionToken) await deleteSession(sessionToken).catch(() => {});
    if (mobileToken) await deleteMobileSession(mobileToken).catch(() => {});
    await closeAuthStore();
  }
});
