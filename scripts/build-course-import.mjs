import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";

const outputPath = path.resolve("supabase/course-import-data.json");

function decodeHtml(value) {
  return String(value || "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/\s+/g, " ")
    .trim();
}

function parseCell(raw, attrs) {
  const links = [...raw.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi)].map((match) => ({
    href: decodeHtml(match[1]),
    title: decodeHtml(match[2]),
  }));
  return {
    text: decodeHtml(raw),
    links,
    colspan: Math.max(1, Number(attrs.match(/colspan="(\d+)"/i)?.[1] || 1)),
  };
}

function parseRows(html) {
  return [...html.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)].map((rowMatch) => {
    const cells = [];
    for (const match of rowMatch[1].matchAll(/<td\b([^>]*)>([\s\S]*?)<\/td>/gi)) {
      const cell = parseCell(match[2], match[1]);
      for (let index = 0; index < cell.colspan; index += 1) {
        cells.push({ ...cell, links: index === 0 ? cell.links : [] });
      }
    }
    return cells;
  });
}

function makeId(value) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "")
    .slice(0, 90);
}

function normalizeRoute(value) {
  const route = String(value || "").replace(/\s+/g, " ").trim();
  return route && route !== "LỘ TRÌNH" ? route : "Bài giảng";
}

async function buildSheetCourse(grade) {
  const html = await readFile(`/tmp/grade${grade}-sheet.html`, "utf8");
  const rows = parseRows(html);
  const routeIndex = rows.findIndex((row) => row.some((cell) => cell.text.includes("LỘ TRÌNH")));
  if (routeIndex < 0) throw new Error(`Không tìm thấy hàng lộ trình lớp ${grade}`);

  const routeRow = rows[routeIndex];
  const detailRow = rows[routeIndex + 1] || [];
  const lessons = [];
  const sectionTitles = [];

  for (const row of rows.slice(routeIndex + 1)) {
    const weekMatch = row[0]?.text.match(/TUẦN\s*(\d+)/i);
    if (!weekMatch) continue;
    const week = Number(weekMatch[1]);

    for (let column = 1; column < row.length; column += 1) {
      const cell = row[column];
      if (!cell?.links?.length) continue;
      const route = normalizeRoute(routeRow[column]?.text);
      const detail = detailRow[column]?.text || "";
      if (!sectionTitles.includes(route)) sectionTitles.push(route);

      const seen = new Set();
      cell.links.forEach((link, linkIndex) => {
        const key = `${link.href}|${link.title}`;
        if (!link.href || seen.has(key)) return;
        seen.add(key);
        const title = link.title || cell.text || `Tuần ${week}`;
        lessons.push({
          id: `lesson_g${grade}_w${week}_c${column}_${linkIndex}`,
          sectionTitle: route,
          title,
          src: link.href,
          label: `Tuần ${week}`,
          intro: [route, detail].filter(Boolean).join(" · "),
          sortOrder: week * 100 + column * 3 + linkIndex,
        });
      });
    }
  }

  return {
    course: {
      id: `course_grade_${grade}`,
      title: `Toán lớp ${grade} - Khóa đầy đủ`,
      subtitle: `Lộ trình bài giảng theo tuần dành cho học sinh lớp ${grade}`,
      description: `Tổng hợp bài giảng Toán lớp ${grade} của Thầy Vinh và đội ngũ.`,
      coverUrl: "",
      status: "active",
      sortOrder: grade,
    },
    sections: sectionTitles.map((title, index) => ({
      id: `section_g${grade}_${index + 1}_${makeId(title) || "route"}`,
      title,
      description: "",
      status: "active",
      sortOrder: index + 1,
      totalDuration: "",
    })),
    lessons,
  };
}

function buildDriveCourse({ key, grade, level, title, items, sortOrder }) {
  const sectionTitle = "Toàn bộ bài giảng";
  return {
    course: {
      id: `course_grade_${grade}_${key}`,
      title,
      subtitle: `Khóa Toán lớp ${grade} ${level} theo lộ trình cả năm`,
      description: `Bài giảng video lớp ${grade} ${level} từ Google Drive của Thầy Vinh.`,
      coverUrl: "",
      status: "active",
      sortOrder,
    },
    sections: [{
      id: `section_g${grade}_${key}_all`,
      title: sectionTitle,
      description: "",
      status: "active",
      sortOrder: 1,
      totalDuration: "",
    }],
    lessons: items.map((item, index) => {
      const lessonNumber = Number(item.name.match(/^\s*(\d+)/)?.[1] || index + 1);
      return {
        id: `lesson_g${grade}_${key}_${item.id}`,
        sectionTitle,
        title: item.name.replace(/\.mp4$/i, ""),
        src: `https://drive.google.com/file/d/${item.id}/view`,
        label: `Bài ${lessonNumber}`,
        intro: `Bài giảng lớp ${grade} ${level}`,
        sortOrder: lessonNumber * 10 + index,
      };
    }),
  };
}

function buildSheetLinkCourse({ grade, src }) {
  const sectionTitle = "Danh sách bài giảng";
  return {
    course: {
      id: `course_grade_${grade}`,
      title: `Toán lớp ${grade} - Khóa đầy đủ`,
      subtitle: `Danh sách bài giảng Toán lớp ${grade} của Thầy Vinh`,
      description: `Mở trực tiếp danh sách bài giảng gốc trên Google Sheets.`,
      coverUrl: "",
      status: "active",
      sortOrder: grade,
    },
    sections: [{
      id: `section_g${grade}_source`,
      title: sectionTitle,
      description: "",
      status: "active",
      sortOrder: 1,
      totalDuration: "",
    }],
    lessons: [{
      id: `lesson_g${grade}_source`,
      sectionTitle,
      title: `Mở danh sách bài giảng Toán lớp ${grade}`,
      src,
      label: "Nguồn",
      intro: `Danh sách bài giảng Toán lớp ${grade} được cập nhật trực tiếp trên Google Sheets.`,
      sortOrder: 1,
    }],
  };
}

function buildExtractedSheetCourse({ grade, items, routePriority }) {
  const sectionTitles = [...new Set(items.map((item) => item.route))].sort((left, right) => {
    const leftIndex = routePriority.indexOf(left);
    const rightIndex = routePriority.indexOf(right);
    return (leftIndex < 0 ? routePriority.length : leftIndex) - (rightIndex < 0 ? routePriority.length : rightIndex);
  });
  return {
    course: {
      id: `course_grade_${grade}`,
      title: `Toán lớp ${grade} - Khóa đầy đủ`,
      subtitle: `Lộ trình bài giảng theo tuần dành cho học sinh lớp ${grade}`,
      description: `Tổng hợp bài giảng Toán lớp ${grade} của Thầy Vinh và đội ngũ.`,
      coverUrl: "",
      status: "active",
      sortOrder: grade,
    },
    sections: sectionTitles.map((title, index) => ({
      id: title === "NGUỒN TỔNG HỢP" ? `section_g${grade}_source` : `section_g${grade}_${index + 1}_${makeId(title) || "route"}`,
      title,
      description: "",
      status: "active",
      sortOrder: index + 1,
      totalDuration: "",
    })),
    lessons: items.map((item) => ({
      id: item.id,
      sectionTitle: item.route,
      title: item.title,
      src: item.url,
      label: item.week === null ? "Nguồn" : `Tuần ${item.week}`,
      intro: item.route,
      sortOrder: item.sortOrder,
    })),
  };
}

const drive = JSON.parse(await readFile("/tmp/onthi-drive-items.json", "utf8"));
const grade5Source = JSON.parse(await readFile("supabase/source-grade5-links.json", "utf8"));
const grade6Source = JSON.parse(await readFile("supabase/source-grade6-links.json", "utf8"));
const grade7Source = JSON.parse(await readFile("supabase/source-grade7-links.json", "utf8"));
const grade8Source = JSON.parse(await readFile("supabase/source-grade8-links.json", "utf8"));
const grade9Source = JSON.parse(await readFile("supabase/source-grade9-links.json", "utf8"));
const courses = [];
for (const grade of [1, 2, 3, 4]) courses.push(await buildSheetCourse(grade));

courses.push(
  buildExtractedSheetCourse({
    grade: 5,
    items: grade5Source.lessons,
    routePriority: ["BÀI GIẢNG CƠ BẢN", "BÀI GIẢNG CƠ BẢN+", "BÀI GIẢNG MỞ RỘNG", "BÀI GIẢNG NÂNG CAO", "KÈM NHÓM NHỎ - THẦY CÔ PCN", "TOÁN THỰC TẾ - THẦY VINH", "TOÁN HÌNH - THẦY VINH", "CHẮC TÍNH TOÁN - THẦY VINH", "BÀI GIẢNG KHÁC", "TÀI LIỆU TỔNG HỢP", "NGUỒN TỔNG HỢP"],
  }),
  buildExtractedSheetCourse({
    grade: 6,
    items: grade6Source.lessons,
    routePriority: ["BÀI GIẢNG CƠ BẢN", "BÀI GIẢNG CHO HS MỚI", "BÀI GIẢNG MỞ RỘNG", "BÀI GIẢNG NÂNG CAO", "KÈM NHÓM NHỎ - THẦY CÔ PCN", "TOÁN THỰC TẾ - THẦY VINH", "TOÁN HÌNH - THẦY VINH", "CHẮC TÍNH TOÁN - THẦY VINH", "BÀI GIẢNG KHÁC", "TÀI LIỆU TỔNG HỢP", "NGUỒN TỔNG HỢP"],
  }),
  buildExtractedSheetCourse({
    grade: 7,
    items: grade7Source.lessons,
    routePriority: ["BÀI GIẢNG CƠ BẢN", "BÀI GIẢNG CƠ BẢN+", "BÀI GIẢNG MỞ RỘNG", "BÀI GIẢNG NÂNG CAO", "KÈM NHÓM NHỎ - THẦY CÔ PCN", "TOÁN THỰC TẾ - THẦY VINH", "TOÁN HÌNH - THẦY VINH", "CHẮC TÍNH TOÁN - THẦY VINH", "BÀI GIẢNG KHÁC", "TÀI LIỆU TỔNG HỢP", "NGUỒN TỔNG HỢP"],
  }),
  buildExtractedSheetCourse({
    grade: 8,
    items: grade8Source.lessons,
    routePriority: ["BÀI GIẢNG CƠ BẢN", "BÀI GIẢNG CƠ BẢN+", "BÀI GIẢNG MỞ RỘNG", "BÀI GIẢNG NÂNG CAO", "KÈM NHÓM NHỎ - THẦY CÔ PCN", "TOÁN THỰC TẾ - THẦY VINH", "TOÁN HÌNH - THẦY VINH", "CHẮC TÍNH TOÁN - THẦY VINH", "BÀI GIẢNG KHÁC", "TÀI LIỆU TỔNG HỢP", "NGUỒN TỔNG HỢP"],
  }),
  buildExtractedSheetCourse({
    grade: 9,
    items: grade9Source.lessons,
    routePriority: ["BÀI GIẢNG CƠ BẢN", "BÀI GIẢNG CƠ BẢN+", "BÀI GIẢNG MỞ RỘNG", "BÀI GIẢNG NÂNG CAO", "KÈM NHÓM NHỎ - THẦY CÔ PCN", "TOÁN THỰC TẾ - THẦY VINH", "TOÁN HÌNH - THẦY VINH", "CHẮC TÍNH TOÁN - THẦY VINH", "BÀI GIẢNG KHÁC", "TÀI LIỆU TỔNG HỢP", "NGUỒN TỔNG HỢP"],
  }),
);

courses.push(
  buildDriveCourse({ key: "basic", grade: 10, level: "cơ bản", title: "Toán lớp 10 - Cơ bản", items: drive.grade10Basic, sortOrder: 101 }),
  buildDriveCourse({ key: "advanced", grade: 10, level: "nâng cao", title: "Toán lớp 10 - Nâng cao", items: drive.grade10Advanced, sortOrder: 102 }),
  buildDriveCourse({ key: "basic", grade: 11, level: "cơ bản", title: "Toán lớp 11 - Cơ bản", items: drive.grade11Basic, sortOrder: 111 }),
  buildDriveCourse({ key: "advanced", grade: 11, level: "nâng cao", title: "Toán lớp 11 - Nâng cao", items: drive.grade11Advanced, sortOrder: 112 }),
);

await mkdir(path.dirname(outputPath), { recursive: true });
await writeFile(outputPath, `${JSON.stringify({ generatedAt: new Date().toISOString(), courses }, null, 2)}\n`);

const summary = courses.map((entry) => ({
  course: entry.course.title,
  sections: entry.sections.length,
  lessons: entry.lessons.length,
  linkedLessons: entry.lessons.filter((lesson) => lesson.src).length,
}));
console.log(JSON.stringify(summary, null, 2));
