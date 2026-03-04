import { notifyScheduleUpdate, readState, writeState } from '$lib/chrome';
import { newGroup, nowIso } from '$lib/model';

/**
 * @typedef {import('$lib/model').ExtensionState} ExtensionState
 * @typedef {import('$lib/model').Schedule} Schedule
 */

/** @returns {Promise<ExtensionState>} */
export async function loadStateEnsured() {
  const state = await readState();
  if (!Array.isArray(state.capturedData)) {
    state.capturedData = [];
  }
  if (state.groups.length === 0) {
    state.groups = [newGroup()];
    await writeState(state);
  }
  return state;
}

/** @param {ExtensionState} state */
export async function persistState(state) {
  await writeState(state);
  await notifyScheduleUpdate();
}

/** @param {Schedule} schedule */
export async function saveSchedule(schedule) {
  const state = await loadStateEnsured();
  const idx = state.schedules.findIndex((item) => item.id === schedule.id);
  const updated = { ...schedule, updatedAt: nowIso() };

  if (idx === -1) {
    state.schedules = [...state.schedules, updated];
  } else {
    state.schedules[idx] = updated;
  }

  await persistState(state);
}

/** @param {string} id */
export async function deleteSchedule(id) {
  const state = await loadStateEnsured();
  state.schedules = state.schedules.filter((item) => item.id !== id);
  await persistState(state);
}
