/**
 * Standalone Red Blood Cell (RBC) compatibility lookup helper.
 * Shared cleanly by both the Node.js backend (requests.routes.js) and the browser UI.
 *
 * Order in each array reflects clinical priority:
 * 1) Exact ABO/Rh match first
 * 2) Compatible Rh-negative / O-group fallbacks (O- is the universal RBC donor)
 */
export const COMPATIBLE_DONORS = {
  'O-': ['O-'],
  'O+': ['O+', 'O-'],
  'A-': ['A-', 'O-'],
  'A+': ['A+', 'A-', 'O+', 'O-'],
  'B-': ['B-', 'O-'],
  'B+': ['B+', 'B-', 'O+', 'O-'],
  'AB-': ['AB-', 'A-', 'B-', 'O-'],
  'AB+': ['AB+', 'AB-', 'A+', 'A-', 'B+', 'B-', 'O+', 'O-'],
};

/**
 * Returns compatible donor blood groups for a given patient blood group, sorted by priority.
 */
export function getCompatibleDonorGroups(patientGroup) {
  return COMPATIBLE_DONORS[patientGroup] ? [...COMPATIBLE_DONORS[patientGroup]] : [];
}

/**
 * Checks whether a donor blood group can safely be transfused into a patient blood group.
 */
export function isCompatible(donorGroup, patientGroup) {
  const allowed = COMPATIBLE_DONORS[patientGroup];
  return Array.isArray(allowed) && allowed.includes(donorGroup);
}

/**
 * Provides a plain clinical explanation of why a donor blood group matches a patient group.
 */
export function explainCompatibility(donorGroup, patientGroup) {
  if (!isCompatible(donorGroup, patientGroup)) {
    return 'Incompatible — risk of transfusion reaction due to ABO/Rh antibodies.';
  }
  if (donorGroup === patientGroup) {
    return 'Exact ABO & Rh match (Preferred first choice).';
  }
  if (donorGroup === 'O-') {
    return 'Universal RBC donor (O-) — safe for emergency or cross-group issue.';
  }
  if (donorGroup.endsWith('-') && patientGroup.endsWith('+')) {
    return 'Rh-negative donor compatible with Rh-positive recipient.';
  }
  return 'ABO-compatible donor group (group O or matching antigen profile).';
}
