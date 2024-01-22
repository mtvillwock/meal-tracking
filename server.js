require("dotenv").config();
const app = require("http").createServer((req, res) => res.send("Ahoy!"));

console.log(
  "No value for REACT_APP_API_KEY yet:",
  process.env.REACT_APP_API_KEY
);

if (process.env.NODE_ENV !== "production") {
  require("dotenv").config();
}

console.log(
  "Now the value for REACT_APP_API_KEY is:",
  process.env.REACT_APP_API_KEY
);

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`Server is listening on port ${PORT}`);
});
