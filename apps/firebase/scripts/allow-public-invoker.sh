#!/bin/bash
# ──────────────────────────────────────────────────────
# Script para permitir invocaciones públicas en Cloud Run
# (necesario para que CORS preflight OPTIONS funcione)
#
# Requisitos:
#   - gcloud CLI instalado (https://cloud.google.com/sdk/docs/install)
#   - Autenticado: gcloud auth login
#   - Proyecto configurado: gcloud config set project premad-e743b
# ──────────────────────────────────────────────────────

PROJECT_ID="premad-e743b"
REGION="us-central1"

# Lista de TODAS las Cloud Functions
FUNCTIONS=(
  "bulkCreateDispatchFn"
  "bulkCreateProductionEntriesFn"
  "createCrewFn"
  "createDispatchEntryFn"
  "createInvoiceFn"
  "createProductFn"
  "createProductionEntryFn"
  "createProjectFn"
  "createVariableFn"
  "createWorkTypeFn"
  "deleteBillingEntryFn"
  "deleteCrewFn"
  "deleteDispatchEntryFn"
  "deleteInvoiceFn"
  "deleteProductFn"
  "deleteProductionEntryFn"
  "deleteProjectFn"
  "deleteVariableFn"
  "deleteWorkTypeFn"
  "generateBillingReportFn"
  "getBillingEntriesFn"
  "getCrewsFn"
  "getDispatchEntriesFn"
  "getInvoicesFn"
  "getProductionEntriesFn"
  "getProductsByProjectFn"
  "getProjectsFn"
  "getUsersFn"
  "getVariablesByProductFn"
  "getWorkTypesFn"
  "setUserRoleFn"
  "updateBillingStatusFn"
  "updateCrewFn"
  "updateDispatchEntryFn"
  "updateInvoiceStatusFn"
  "updateProductFn"
  "updateProductionEntryFn"
  "updateProjectFn"
  "updateVariableFn"
  "updateWorkTypeFn"
)

echo "🔧 Setting allUsers invoker on ${#FUNCTIONS[@]} Cloud Run services..."
echo "   Project: $PROJECT_ID | Region: $REGION"
echo ""

FAILED=0
for fn in "${FUNCTIONS[@]}"; do
  # Cloud Run service names are lowercase versions of function names
  SERVICE=$(echo "$fn" | tr '[:upper:]' '[:lower:]')
  echo -n "  ➜ $fn ($SERVICE)... "
  
  gcloud run services add-iam-policy-binding "$SERVICE" \
    --region="$REGION" \
    --member="allUsers" \
    --role="roles/run.invoker" \
    --project="$PROJECT_ID" \
    --quiet 2>/dev/null
  
  if [ $? -eq 0 ]; then
    echo "✅"
  else
    echo "❌ FAILED"
    FAILED=$((FAILED + 1))
  fi
done

echo ""
if [ $FAILED -eq 0 ]; then
  echo "✅ All ${#FUNCTIONS[@]} functions set to allow public invocations!"
else
  echo "⚠️  $FAILED functions failed. Check that the service names match."
fi
echo ""
echo "The functions still validate Firebase Auth tokens inside the code."
echo "This only allows the CORS preflight (OPTIONS) to pass through Cloud Run."
