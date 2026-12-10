// Language toggle for privacy.html. Shares the "keysound-lang" choice with the main page.
const copy = {
  en: {
    pageTitle: "Privacy policy",
    langLabel: "Language",
    back: "Back to Keysound",
    title: "Privacy policy",
    lead: "Keysound runs on your computer and collects no data. No account, no analytics, no telemetry, no tracking.",
    updated: "Last updated",
    keysTitle: "What the app reads",
    keys1: "To play a sound when you type, Keysound listens for key events: which physical key moved and whether it went down or up. It never turns them into characters, so it never knows what you typed.",
    keys2: "On a Mac this needs the Input Monitoring permission, which you grant in System Settings › Privacy & Security and can take back there at any time. Password fields stay silent: Keysound respects Secure Input. Windows asks for no extra permission.",
    keys3: "Key events are turned into sound on your computer and then dropped. They are not written to disk and not sent anywhere.",
    localTitle: "What stays on your computer",
    local1: "Your settings, saved builds, imported sound packs and, if you turn them on, typing stats such as key counts. These live only in the app’s own folder on your computer. Removing the app and its folder removes them.",
    onlineTitle: "When the app goes online",
    online1: "Only to activate or remove a license. The app then sends your license key and what is needed to tie it to this computer, and nothing else. Without a license, the app never connects.",
    online2: "Payment is handled by the store you buy from, under its own privacy policy. Keysound never sees your card details.",
    siteTitle: "This website",
    site1: "No cookies, no analytics, no trackers. Your language choice is kept in your browser’s local storage and never leaves it.",
    site2: "The page and the downloads are served by GitHub Pages and GitHub Releases, and the page asks the GitHub API for the newest Windows installer. GitHub may log technical data such as your IP address, under the GitHub Privacy Statement.",
    shareTitle: "Sharing and selling",
    share1: "Keysound has nothing to sell or share, because it collects nothing.",
    changeTitle: "Changes and questions",
    change1: "If this policy changes, the new version will be posted on this page with a new date.",
    change2: "Questions are welcome at",
  },
  vi: {
    pageTitle: "Chính sách quyền riêng tư",
    langLabel: "Ngôn ngữ",
    back: "Về trang Keysound",
    title: "Chính sách quyền riêng tư",
    lead: "Keysound chạy ngay trên máy của bạn và không thu thập dữ liệu. Không tài khoản, không analytics, không telemetry, không theo dõi.",
    updated: "Cập nhật lần cuối",
    keysTitle: "App đọc những gì",
    keys1: "Để phát tiếng khi bạn gõ, Keysound nghe sự kiện phím: phím vật lý nào được bấm và đang xuống hay lên. App không bao giờ đổi chúng thành chữ, nên không bao giờ biết bạn gõ gì.",
    keys2: "Trên Mac, app cần quyền Input Monitoring, bạn cấp trong System Settings › Privacy & Security và có thể thu hồi ở đó bất cứ lúc nào. Ô mật khẩu luôn im lặng: Keysound tôn trọng Secure Input. Windows không yêu cầu quyền gì thêm.",
    keys3: "Sự kiện phím được biến thành âm thanh ngay trên máy rồi bỏ đi. Chúng không được ghi xuống ổ đĩa và không được gửi đi đâu cả.",
    localTitle: "Những gì nằm lại trên máy bạn",
    local1: "Cài đặt, các build đã lưu, sound pack đã nhập và, nếu bạn bật, thống kê gõ phím như số lần bấm. Tất cả chỉ nằm trong thư mục riêng của app trên máy bạn. Gỡ app và thư mục đó là xoá hết.",
    onlineTitle: "Khi nào app kết nối mạng",
    online1: "Chỉ khi kích hoạt hoặc gỡ license. Lúc đó app gửi license key và thông tin cần để gắn key với máy này, ngoài ra không gì khác. Không dùng license thì app không bao giờ kết nối.",
    online2: "Việc thanh toán do cửa hàng bạn mua xử lý, theo chính sách quyền riêng tư của họ. Keysound không bao giờ thấy thông tin thẻ của bạn.",
    siteTitle: "Trang web này",
    site1: "Không cookie, không analytics, không trình theo dõi. Lựa chọn ngôn ngữ được lưu trong local storage của trình duyệt và không rời khỏi đó.",
    site2: "Trang và các file tải về do GitHub Pages và GitHub Releases phục vụ, và trang hỏi GitHub API để lấy bản cài Windows mới nhất. GitHub có thể ghi lại dữ liệu kỹ thuật như địa chỉ IP, theo GitHub Privacy Statement.",
    shareTitle: "Chia sẻ và mua bán dữ liệu",
    share1: "Keysound không có gì để bán hay chia sẻ, vì app không thu thập gì cả.",
    changeTitle: "Thay đổi và câu hỏi",
    change1: "Nếu chính sách này thay đổi, bản mới sẽ được đăng ở trang này kèm ngày mới.",
    change2: "Mọi câu hỏi xin gửi về",
  },
}

let lang = localStorage.getItem("keysound-lang") === "vi" ? "vi" : "en"

function applyCopy() {
  const t = copy[lang]
  document.documentElement.lang = lang
  document.title = `Keysound: ${t.pageTitle}`
  document.querySelector(".lang").setAttribute("aria-label", t.langLabel)
  for (const el of document.querySelectorAll("[data-i18n]")) el.textContent = t[el.dataset.i18n]
  for (const btn of document.querySelectorAll(".lang button")) {
    btn.setAttribute("aria-pressed", String(btn.dataset.lang === lang))
  }
}

for (const btn of document.querySelectorAll(".lang button")) {
  btn.addEventListener("click", () => {
    lang = btn.dataset.lang
    localStorage.setItem("keysound-lang", lang)
    applyCopy()
  })
}

applyCopy()
