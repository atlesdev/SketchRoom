// These statements run inside the same transactional batch as the board revision.
// The precondition includes the original HTML and all geometry and lock fields.
export const replaceHTML = "UPDATE items SET body=? WHERE owner=? AND board=? AND id=? AND body=? AND json_extract(body,'$.kind')='html'"
export const applyHTML = replaceHTML+" AND COALESCE(json_extract(body,'$.locked'),0)=0 AND EXISTS (SELECT 1 FROM boards WHERE owner=? AND id=? AND archived=0)"
export const deleteHTML = "DELETE FROM items WHERE owner=? AND board=? AND id=? AND body=? AND json_extract(body,'$.kind')='html'"
export const removeOthers = "DELETE FROM items WHERE owner=? AND board=? AND id IN (SELECT value FROM json_each(?)) AND json_extract(body,'$.kind')!='html'"
export const insertHTML = "INSERT OR IGNORE INTO items (owner,board,id,body,created) SELECT ?,?,?,?,? WHERE EXISTS (SELECT 1 FROM boards WHERE owner=? AND id=? AND archived=0)"
