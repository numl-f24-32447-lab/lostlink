function makeReferenceNo(id) {
  const year = new Date().getFullYear();
  return `LL-${year}-${String(id).padStart(6, '0')}`;
}

module.exports = { makeReferenceNo };