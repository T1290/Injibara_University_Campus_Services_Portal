export function getErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  if (!error) return fallback;
  if (error.code === 'ERR_NETWORK') {
    return 'Cannot reach the CampServe API. Confirm the backend is running and VITE_API_URL is correct.';
  }
  if (error.response?.data?.message) {
    return error.response.data.message;
  }
  if (error.message) return error.message;
  return fallback;
}

export function getFieldErrors(error) {
  const details = error?.response?.data?.errors;
  if (!Array.isArray(details)) return {};
  return details.reduce((accumulator, item) => {
    if (item?.field && !accumulator[item.field]) {
      accumulator[item.field] = item.message;
    }
    return accumulator;
  }, {});
}

export function fieldError(errors, field) {
  return errors?.[field] || null;
}
