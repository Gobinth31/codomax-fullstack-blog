const express = require("express");
const { createApp } = require("./backend/src/app");

module.exports = createApp({ app: express() });
