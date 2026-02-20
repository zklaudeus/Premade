// Cloud Functions entry point

// Projects
export { createProjectFn, getProjectsFn, updateProjectFn } from "./functions/projects/index.ts";

// Products & Variables
export {
  createProductFn,
  getProductsByProjectFn,
  updateProductFn,
  createVariableFn,
  getVariablesByProductFn,
  updateVariableFn,
  deleteVariableFn,
} from "./functions/products/index.ts";

// Crews
export { createCrewFn, getCrewsFn, updateCrewFn, deleteCrewFn } from "./functions/crews/index.ts";

// Production
export {
  createProductionEntryFn,
  bulkCreateProductionEntriesFn,
  getProductionEntriesFn,
} from "./functions/production/index.ts";

// Dispatch
export { createDispatchEntryFn, getDispatchEntriesFn } from "./functions/dispatch/index.ts";

// Billing
export {
  generateBillingReportFn,
  getBillingEntriesFn,
  updateBillingStatusFn,
} from "./functions/billing/index.ts";
