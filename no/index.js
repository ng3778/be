const express = require("express");
const app = express();
const cors = require("cors");
const bodyParser = require("body-parser");
const session = require("express-session");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
require("dotenv").config();

const dbConnect = require("./db/dbConnect");
const User = require("./db/userModel");
const Photo = require("./db/photoModel");

dbConnect();

app.set("trust proxy", 1);
const allowedOrigins = ["https://2l9gv8.csb.app", "http://localhost:3000"];

app.use(
  cors({
    origin: function (origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(new Error("Not allowed by CORS"));
      }
    },
    credentials: true,
  })
);
app.use(bodyParser.json());
app.use("/images", express.static(path.join(__dirname, "images")));

app.use(
  session({
    secret: "secret_photo_app_key",
    resave: false,
    saveUninitialized: false,
    cookie: { secure: true, sameSite: "none" },
  })
);

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = "./images";
    if (!fs.existsSync(dir)) fs.mkdirSync(dir);
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    cb(null, Date.now() + path.extname(file.originalname));
  },
});
const upload = multer({ storage: storage });

app.post("/user", async (req, res) => {
  const {
    login_name,
    password,
    first_name,
    last_name,
    location,
    description,
    occupation,
  } = req.body;
  if (!login_name || !password || !first_name || !last_name) {
    return res.status(400).send("Thiếu thông tin bắt buộc.");
  }
  try {
    const existing = await User.findOne({ login_name });
    if (existing) return res.status(400).send("Tên đăng nhập đã tồn tại.");
    const newUser = new User({
      login_name,
      password,
      first_name,
      last_name,
      location,
      description,
      occupation,
    });
    await newUser.save();
    res.status(200).send({ login_name: newUser.login_name });
  } catch (error) {
    res.status(400).send("Lỗi đăng ký.");
  }
});

app.post("/admin/login", async (req, res) => {
  const { login_name, password } = req.body;
  try {
    const user = await User.findOne({ login_name });
    if (!user || user.password !== password) {
      return res.status(400).send("Sai thông tin đăng nhập.");
    }
    req.session.userId = user._id;
    req.session.firstName = user.first_name;
    res.status(200).send({
      _id: user._id,
      first_name: user.first_name,
      last_name: user.last_name,
    });
  } catch (error) {
    res.status(500).send("Lỗi server.");
  }
});

app.post("/admin/logout", (req, res) => {
  if (!req.session.userId) return res.status(400).send("Chưa đăng nhập.");
  req.session.destroy();
  res.clearCookie("connect.sid");
  res.status(200).send("Đã đăng xuất.");
});

app.use((req, res, next) => {
  if (req.session.userId) next();
  else res.status(401).send("Unauthorized");
});

app.get("/photos", async (req, res) => {
  try {
    const photos = await Photo.find()
      .populate("user_id", "first_name last_name")
      .populate("comments.user_id", "first_name last_name");
    res.status(200).send(photos);
  } catch (error) {
    res.status(500).send("Lỗi lấy ảnh.");
  }
});

app.post("/commentsOfPhoto/:photo_id", async (req, res) => {
  const { comment } = req.body;
  if (!comment) return res.status(400).send("Bình luận trống.");
  try {
    const photo = await Photo.findById(req.params.photo_id);
    if (!photo) return res.status(400).send("Không tìm thấy ảnh.");
    photo.comments.push({
      comment: comment,
      user_id: req.session.userId,
    });
    await photo.save();
    res.status(200).send(photo);
  } catch (error) {
    res.status(500).send("Lỗi lưu bình luận.");
  }
});

app.post("/photos/new", upload.single("photo"), async (req, res) => {
  if (!req.file) return res.status(400).send("Không có file.");
  try {
    const newPhoto = new Photo({
      file_name: req.file.filename,
      user_id: req.session.userId,
    });
    await newPhoto.save();
    res.status(200).send(newPhoto);
  } catch (error) {
    res.status(500).send("Lỗi lưu ảnh.");
  }
});

app.listen(8080, () => {});
