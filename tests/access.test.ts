import { canView, isAdminOf, isParticipant, isStaff, seesAnswers } from '../src/lib/access';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';


const STAFF = '200000000000000001';
const OTHER_ROLE = '200000000000000009';
const CREATOR = '300000000000000001';
const CLAIMER = '300000000000000002';
const ADDED = '300000000000000003';
const STRANGER = '300000000000000004';

const ticket = { createdById: CREATOR, claimedById: CLAIMER, addedMembers: [ADDED] };
const category = { supportRoles: [STAFF] };
const viewer = (userId: string, roles: string[] = [], admin = false) => ({ userId, roles, admin });

describe('who sees a ticket', () => {
  it('its creator, claimer and added members', () => {
    for (const userId of [CREATOR, CLAIMER, ADDED])
      assert.equal(canView(viewer(userId), ticket, category), true, userId);
    assert.equal(isParticipant(ticket, STRANGER), false);
  });

  it('the support roles of its category, and admins', () => {
    assert.equal(canView(viewer(STRANGER, [STAFF]), ticket, category), true);
    assert.equal(canView(viewer(STRANGER, [], true), ticket, category), true);
    assert.equal(isStaff(viewer(STRANGER, [STAFF]), category), true);
  });

  it('nobody else', () => {
    assert.equal(canView(viewer(STRANGER), ticket, category), false);
    assert.equal(canView(viewer(STRANGER, [OTHER_ROLE]), ticket, category), false);
  });

  it("a deleted category: admins and the ticket's own people only", () => {
    assert.equal(canView(viewer(STRANGER, [STAFF]), ticket, null), false);
    assert.equal(isStaff(viewer(STRANGER, [STAFF]), null), false);
    assert.equal(canView(viewer(STRANGER, [], true), ticket, null), true);
    assert.equal(canView(viewer(CREATOR), ticket, null), true);
  });

  it('a participant is not staff: deleted messages stay hidden from them', () => {
    assert.equal(isStaff(viewer(CREATOR), category), false);
    assert.equal(isStaff(viewer(CLAIMER), category), false);
  });

  it("a support member isn't staff on their own ticket, like in the bot, but an admin is", () => {
    const own = { ...ticket, createdById: STRANGER };
    assert.equal(isStaff(viewer(STRANGER, [STAFF]), category, own), false);
    assert.equal(canView(viewer(STRANGER, [STAFF]), own, category), true);
    assert.equal(isStaff(viewer(STRANGER, [STAFF], true), category, own), true);
    assert.equal(isStaff(viewer(STRANGER, [STAFF]), category, ticket), true);
  });

  it('form answers: its staff and the member who wrote them, not the others in it', () => {
    assert.equal(seesAnswers(viewer(CREATOR), ticket, category), true);
    assert.equal(seesAnswers(viewer(STRANGER, [STAFF]), ticket, category), true);
    assert.equal(seesAnswers(viewer(STRANGER, [], true), ticket, null), true);
    assert.equal(seesAnswers(viewer(ADDED), ticket, category), false);
    assert.equal(seesAnswers(viewer(CLAIMER), ticket, category), false);
  });
});

describe('server admins', () => {
  it('the owner, or the Administrator permission', () => {
    assert.equal(isAdminOf({ owner: true, permissions: '0' }), true);
    assert.equal(isAdminOf({ owner: false, permissions: '8' }), true);
    assert.equal(isAdminOf({ owner: false, permissions: String((1n << 40n) | 8n) }), true);
  });

  it('not Manage Server or other permissions alone', () => {
    assert.equal(isAdminOf({ owner: false, permissions: '32' }), false);
    assert.equal(isAdminOf({ owner: false, permissions: String(1n << 40n) }), false);
  });

  it('a malformed permissions value counts as none', () => {
    assert.equal(isAdminOf({ owner: false, permissions: 'not-a-number' }), false);
  });
});
