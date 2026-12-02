// The account handlers live in three files, grouped by what they do (signing
// in and email checks, the account itself, passwords), with the pieces they
// share in authHelpers.js. This file puts the handlers back together so the
// routes can keep requiring one module.
module.exports = {
  ...require("./authSessionController"),
  ...require("./authAccountController"),
  ...require("./authPasswordController"),
};
