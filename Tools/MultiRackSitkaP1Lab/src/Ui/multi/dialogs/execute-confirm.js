// S0c provenance: dialogs/execute-confirm.js [L4] — section(s) 6 from multi.js
import { approvedClears, approvedPlantings } from '../store.js';
  // ---- Execute request snapshot ----------------------------------------------------------------------------------------
  // Wave 4 removed the "Confirm felling" dialog: Approve is the player's confirmation and Execute runs at once. What is left
  // here is the frozen snapshot commands.js executeApprovedPlan sends: the fence (session, source, plan-state revision), the
  // plan ID and the execution key, so a plan that changed meanwhile is refused by the server instead of executed, plus the
  // clears and plantings the receipt reports afterwards. The module keeps its name so the module graph and routes stay as
  // they are (review cleanup F-05).

  function frozen(value) {
    if (value && typeof value === 'object') {
      for (const inner of Object.values(value)) frozen(inner);
      Object.freeze(value);
    }
    return value;
  }

  export function confirmationOf(view) {
    const plan = view.approved;
    return frozen({
      sessionId: view.sessionId,
      source: Object.assign({}, view.source),
      planStateRevision: view.planStateRevision,
      planId: plan.planId,
      executionKey: plan.executionKey,
      clears: approvedClears().map((order) => ({ areaId: order.areaId, column: order.column, row: order.row })),
      plantings: approvedPlantings().map((order) => ({ orderId: order.orderId, kind: order.kind, areaId: order.areaId,
        speciesId: order.speciesId || null, xm: order.xm, zm: order.zm })),
    });
  }
