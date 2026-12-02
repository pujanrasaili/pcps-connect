// The admin handlers live in three files, grouped by what they manage. This
// file puts them back together so the routes (and anything else) can keep
// requiring one module.
module.exports = {
  ...require("./adminUserController"),
  ...require("./adminEventController"),
  ...require("./adminReportController"),
};
