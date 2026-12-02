const { notifyNewLeaders } = require("../utils/notifyNewLeaders");
const User = require("../models/User");
const Event = require("../models/Event");
const Registration = require("../models/Registration");
const ClubMembership = require("../models/ClubMembership");
const Club = require("../models/Club");
const { isAdmin, ledClubs } = require("../utils/clubAccess");
const AuditLog = require("../models/AuditLog");
const { recordAudit } = require("../utils/audit");
const { safeError } = require("../utils/errorMessage");
const { buildAttendanceReport, reportRange } = require("../utils/attendanceReport");
const { fillMonthly, rankClubs } = require("../utils/insights");
const { weekWindows, trend } = require("../utils/weekSummary");

const FORBIDDEN = { message: "Access denied: insufficient permissions" };

// GET /api/admin/clubs/:id/leaders -- the students who run this club's events
async function getClubLeaders(req, res) {
  try {
    const club = await Club.findById(req.params.id).select("name +leaders").populate("leaders", "name email studentId");
    if (!club) return res.status(404).json({ message: "Club not found" });
    res.status(200).json({ leaders: club.leaders });
  } catch (err) {
    res.status(500).json({ message: safeError(err, "Failed to fetch club leaders") });
  }
}

// PUT /api/admin/clubs/:id/leaders  { userIds: [...] }
// Replaces the club's leader list. Leaders must be approved student accounts;
// they can then manage only this club's events (utils/clubAccess.js).
async function setClubLeaders(req, res) {
  try {
    const { userIds } = req.body;
    if (!Array.isArray(userIds) || userIds.length > 10 || userIds.some((id) => typeof id !== "string" || !/^[a-f\d]{24}$/i.test(id))) {
      return res.status(400).json({ message: "userIds must be a list of up to 10 user ids" });
    }
    const unique = [...new Set(userIds)];

    const club = await Club.findById(req.params.id).select("name +leaders");
    if (!club) return res.status(404).json({ message: "Club not found" });

    const users = await User.find({ _id: { $in: unique }, approvalStatus: "approved" }).select("name email studentId language");
    if (users.length !== unique.length) {
      return res.status(400).json({ message: "Every leader must be an approved student account" });
    }

    const before = new Set((club.leaders || []).map(String));
    club.leaders = users.map((u) => u._id);
    await club.save();
    // Only people who weren't already leaders hear about it. Best-effort.
    const added = users.filter((u) => !before.has(String(u._id)));
    if (added.length) Promise.resolve(notifyNewLeaders(added, club)).catch(() => {});
    await recordAudit(
      req.user,
      "club.leaders",
      `Set the leaders of "${club.name}" to ${users.length ? users.map((u) => u.name).join(", ") : "nobody"}`
    );

    res.status(200).json({ message: "Club leaders updated", leaders: users });
  } catch (err) {
    res.status(500).json({ message: safeError(err, "Failed to update club leaders") });
  }
}

// GET /api/admin/audit  -- most recent admin actions, newest first
async function getAuditLog(req, res) {
  try {
    const entries = await AuditLog.find().sort({ createdAt: -1 }).limit(200);
    res.status(200).json({ entries });
  } catch (err) {
    res.status(500).json({ message: safeError(err, "Failed to fetch activity log") });
  }
}

// GET /api/admin/attendance-report   (?all=1, ?from=, ?to=)
// Turnout and ratings for the 8 most recent past events, so organisers can
// see which events actually brought people in without opening each one.
// ?from= and ?to= narrow the report to a period (a semester, say).
async function getAttendanceReport(req, res) {
  try {
    const range = reportRange(req.query);
    if (range.error) return res.status(400).json({ message: range.error });
    // Admins see every event; a club leader only sees their own clubs'.
    const filter = { date: { $lt: new Date() } };
    if (range.from) filter.date.$gte = range.from;
    if (range.to) filter.date.$lte = range.to;
    if (!isAdmin(req.user)) {
      const led = await ledClubs(req.user);
      if (led.length === 0) return res.status(403).json({ message: FORBIDDEN });
      // Events a club co-hosts count in its report too.
      filter.$or = [{ club: { $in: led.map((c) => c._id) } }, { coHosts: { $in: led.map((c) => c._id) } }];
    }

    // The overview card shows the latest 8; "?all=1" returns every past event
    // (capped) so staff can download a full report for the college.
    const everything = req.query?.all === "1";
    const events = await Event.find(filter)
      .sort({ date: -1 })
      .limit(everything ? 500 : 8)
      .select("title date club")
      .populate("club", "name");

    const stats = await Registration.aggregate([
      { $match: { event: { $in: events.map((e) => e._id) }, status: { $ne: "pending" } } },
      {
        $group: {
          _id: "$event",
          registered: { $sum: 1 },
          attended: { $sum: { $cond: ["$attended", 1, 0] } },
          ratingSum: { $sum: { $ifNull: ["$rating", 0] } },
          ratingCount: { $sum: { $cond: [{ $gt: ["$rating", 0] }, 1, 0] } },
        },
      },
    ]);

    res.status(200).json(buildAttendanceReport(events, stats));
  } catch (err) {
    res.status(500).json({ message: safeError(err, "Failed to build attendance report") });
  }
}

// GET /api/admin/week  (admin only)
// "Last 7 days" card: new students and new registrations against the week
// before, plus how many events are coming up in the next 7 days.
async function getWeekSummary(req, res) {
  try {
    const { thisStart, prevStart, now, nextWeekEnd } = weekWindows(new Date());
    const live = { status: { $nin: ["cancelled", "pending"] } };
    const [students, prevStudents, regs, prevRegs, upcoming] = await Promise.all([
      User.countDocuments({ createdAt: { $gte: thisStart, $lte: now } }),
      User.countDocuments({ createdAt: { $gte: prevStart, $lt: thisStart } }),
      Registration.countDocuments({ ...live, createdAt: { $gte: thisStart, $lte: now } }),
      Registration.countDocuments({ ...live, createdAt: { $gte: prevStart, $lt: thisStart } }),
      Event.countDocuments({ date: { $gte: now, $lte: nextWeekEnd } }),
    ]);
    res.status(200).json({
      newStudents: trend(students, prevStudents),
      registrations: trend(regs, prevRegs),
      upcomingEvents: upcoming,
    });
  } catch (err) {
    res.status(500).json({ message: safeError(err, "Failed to build the weekly summary") });
  }
}

// GET /api/admin/insights  (admin only)
// Three small trends for the overview: registrations per month (last 6),
// the most popular clubs by members, and overall turnout at past events.
async function getInsights(req, res) {
  try {
    const now = new Date();
    const since = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5, 1));

    const [monthly, memberCounts, pastEvents] = await Promise.all([
      Registration.aggregate([
        { $match: { createdAt: { $gte: since }, status: { $nin: ["cancelled", "pending"] } } },
        { $group: { _id: { y: { $year: "$createdAt" }, m: { $month: "$createdAt" } }, count: { $sum: 1 } } },
      ]),
      ClubMembership.aggregate([{ $group: { _id: "$club", members: { $sum: 1 } } }, { $sort: { members: -1 } }, { $limit: 5 }]),
      Event.find({ date: { $lt: now } }).select("_id"),
    ]);

    const clubs = memberCounts.length ? await Club.find({ _id: { $in: memberCounts.map((c) => c._id) } }).select("name") : [];

    let attended = 0;
    let registered = 0;
    if (pastEvents.length) {
      const [totals] = await Registration.aggregate([
        { $match: { event: { $in: pastEvents.map((e) => e._id) }, status: { $nin: ["cancelled", "pending"] } } },
        { $group: { _id: null, registered: { $sum: 1 }, attended: { $sum: { $cond: ["$attended", 1, 0] } } } },
      ]);
      attended = totals?.attended || 0;
      registered = totals?.registered || 0;
    }

    res.status(200).json({
      registrationsByMonth: fillMonthly(monthly, now, 6),
      topClubs: rankClubs(memberCounts, clubs),
      attendance: { attended, registered, rate: registered ? Math.round((attended / registered) * 100) : null },
    });
  } catch (err) {
    res.status(500).json({ message: safeError(err, "Failed to build insights") });
  }
}

module.exports = {
  getClubLeaders,
  setClubLeaders,
  getAuditLog,
  getAttendanceReport,
  getWeekSummary,
  getInsights,
};
