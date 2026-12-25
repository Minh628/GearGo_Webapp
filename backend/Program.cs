using GearGo.Data;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi;
using System.Text;
using GearGo.BackgroundJobs;
using GearGo.Services.Implements.DonThue;
using GearGo.Services.Implements.HeThong;
using GearGo.Services.Implements.Kho;
using GearGo.Services.Implements.KhuyenMai;
using GearGo.Services.Implements.NoiDung;
using GearGo.Services.Implements.TaiChinh;
using GearGo.Services.Interfaces;
using GearGo.Services.Strategies;

// Nạp biến môi trường từ file .env (ở backend/.env hoặc root/.env) nếu chưa được set
foreach (var envPath in new[] { Path.Combine(Directory.GetCurrentDirectory(), ".env"), Path.Combine(Directory.GetCurrentDirectory(), "..", ".env") })
{
    if (!File.Exists(envPath)) continue;
    foreach (var rawLine in File.ReadAllLines(envPath))
    {
        var line = rawLine.Trim();
        if (string.IsNullOrEmpty(line) || line.StartsWith('#')) continue;
        var sep = line.IndexOf('=');
        if (sep <= 0) continue;
        var key = line[..sep].Trim();
        var val = line[(sep + 1)..].Trim().Trim('"');
        if (string.IsNullOrEmpty(Environment.GetEnvironmentVariable(key)))
            Environment.SetEnvironmentVariable(key, val);
    }
    break;
}

var builder = WebApplication.CreateBuilder(args);

// ── 1. API Controllers ────────────────────────────────────────────────────────
// Sử dụng AddControllers cho kiến trúc Web API (React) thay vì AddControllersWithViews (MVC)
builder.Services.AddControllers()
    .AddJsonOptions(options =>
    {
        options.JsonSerializerOptions.ReferenceHandler = System.Text.Json.Serialization.ReferenceHandler.IgnoreCycles;
        // Chuẩn hóa DateTime Kind=Unspecified từ PostgreSQL thành UTC để client JS không bị lệch 7 tiếng
        options.JsonSerializerOptions.Converters.Add(new UtcDateTimeJsonConverter());
        options.JsonSerializerOptions.Converters.Add(new UtcNullableDateTimeJsonConverter());
        // RC-1 / Batch 1 foundation: serialize mọi C# enum ra chuỗi để Frontend mapper không bị lệch
        // chỉ số số nguyên khi so sánh (TrangThaiKinhDoanh, TrangThaiPhieuNhap, LoaiKhuyenMai, ...).
        // Unit tests gọi trực tiếp C# Services (không qua HTTP pipeline) nên an toàn với 164/164 pass.
        options.JsonSerializerOptions.Converters.Add(new System.Text.Json.Serialization.JsonStringEnumConverter());
    });
// Hỗ trợ sinh tài liệu Swagger/OpenAPI
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(options =>
{
    // 1. Định nghĩa chuẩn xác thực JWT Bearer
    options.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
    {
        Name = "Authorization",
        Type = SecuritySchemeType.Http,
        Scheme = "Bearer",
        BearerFormat = "JWT",
        In = ParameterLocation.Header,
        Description = "Nhập trực tiếp chuỗi JWT Token vào ô bên dưới (không cần gõ thêm chữ 'Bearer ')"
    });

    // 2. Áp dụng bảo mật cho toàn bộ endpoint
    options.AddSecurityRequirement(document => new OpenApiSecurityRequirement
    {
        [new OpenApiSecuritySchemeReference("Bearer", document)] = new List<string>()
    });
});

// ── 2. Database Context ───────────────────────────────────────────────────────
// Cấu hình kết nối PostgreSQL thông qua Entity Framework Core
builder.Services.AddDbContext<ApplicationDbContext>(opt =>
    opt.UseNpgsql(builder.Configuration.GetConnectionString("DefaultConnection")));

// ── 3. Xác thực (Authentication - JWT) ────────────────────────────────────────
// Cấu hình JWT Bearer thay cho Cookie thuần vì React SPA ưu tiên dùng Token
var secretKey = builder.Configuration["Jwt:SecretKey"]!;
builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(opt =>
    {
        opt.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuerSigningKey = true,
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(secretKey)),
            ValidateIssuer = false, // Có thể bật lên true trong môi trường Production
            ValidateAudience = false, // Có thể bật lên true trong môi trường Production
            ClockSkew = TimeSpan.Zero
        };

        // W5-T1: quyền xét theo trạng thái/vai trò HIỆN TẠI trong database ở mọi request bảo vệ,
        // không tin vai trò trong JWT cấp trước đó (không có cache nên đổi quyền/khóa có hiệu lực ngay).
        opt.Events = new JwtBearerEvents
        {
            OnTokenValidated = async ctx =>
            {
                // UC1.3 / UC1.12: Từ chối token đã đăng xuất hoặc đã đổi mật khẩu trong IMemoryCache.
                var authHeader = ctx.Request.Headers.Authorization.ToString();
                if (authHeader.StartsWith("Bearer ", StringComparison.OrdinalIgnoreCase))
                {
                    var rawToken = authHeader["Bearer ".Length..].Trim();
                    var hash = Convert.ToHexString(System.Security.Cryptography.SHA256.HashData(Encoding.UTF8.GetBytes(rawToken)));
                    var cache = ctx.HttpContext.RequestServices.GetRequiredService<Microsoft.Extensions.Caching.Memory.IMemoryCache>();
                    if (cache.TryGetValue($"revoked_token:{hash}", out _))
                    {
                        ctx.Fail("Phiên đăng nhập đã kết thúc.");
                        return;
                    }
                }

                var raw = ctx.Principal?.FindFirst("MaTaiKhoan")?.Value
                          ?? ctx.Principal?.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value;
                if (!long.TryParse(raw, out var maTaiKhoan))
                {
                    ctx.Fail("Token không chứa mã tài khoản.");
                    return;
                }

                // v2 §8.2 — cache trạng thái tài khoản TTL 60s, không query DB mỗi request.
                // Key: account_state:{maTaiKhoan}; invalidation ở service đổi vai trò/khóa tài khoản.
                var memoryCache = ctx.HttpContext.RequestServices.GetRequiredService<Microsoft.Extensions.Caching.Memory.IMemoryCache>();
                var cacheKey = $"account_state:{maTaiKhoan}";
                if (!memoryCache.TryGetValue<(string VaiTro, string TrangThai, string? TrangThaiLamViec)>(cacheKey, out var tk))
                {
                    var db = ctx.HttpContext.RequestServices.GetRequiredService<ApplicationDbContext>();
                    var row = await db.TaiKhoans.AsNoTracking()
                        .Where(t => t.MaTaiKhoan == maTaiKhoan)
                        .Select(t => new
                        {
                            t.VaiTro,
                            t.TrangThai,
                            TrangThaiLamViec = t.NhanVien != null ? t.NhanVien.TrangThaiLamViec : null
                        })
                        .FirstOrDefaultAsync(ctx.HttpContext.RequestAborted);
                    if (row == null)
                    {
                        ctx.Fail("Tài khoản không còn hiệu lực.");
                        return;
                    }
                    tk = (row.VaiTro, row.TrangThai, row.TrangThaiLamViec);
                    memoryCache.Set(cacheKey, tk, TimeSpan.FromSeconds(60));
                }

                // Tài khoản bị khóa / nhân sự đã nghỉ việc: token không còn hợp lệ (401).
                if (tk.TrangThai != "HoatDong" || tk.TrangThaiLamViec == "DaNghiViec")
                {
                    ctx.Fail("Tài khoản không còn hiệu lực.");
                    return;
                }

                // Thay claim vai trò bằng vai trò hiện tại; policy sẽ trả 403 nếu không còn đủ quyền.
                if (ctx.Principal?.Identity is System.Security.Claims.ClaimsIdentity identity)
                {
                    var cu = identity.FindAll(System.Security.Claims.ClaimTypes.Role).ToList();
                    if (cu.Count != 1 || cu[0].Value != tk.VaiTro)
                    {
                        foreach (var c in cu) identity.RemoveClaim(c);
                        identity.AddClaim(new System.Security.Claims.Claim(System.Security.Claims.ClaimTypes.Role, tk.VaiTro));
                        ctx.HttpContext.Items["QuyenDaThayDoi"] = true;
                    }
                }
            },
            OnForbidden = async ctx =>
            {
                // v2 §8.11 — luôn trả body JSON cho 403; FE phân nhánh theo maLoi.
                if (ctx.Response.HasStarted) return;
                ctx.Response.ContentType = "application/json";
                var payload = ctx.HttpContext.Items.ContainsKey("QuyenDaThayDoi")
                    ? new { maLoi = "QUYEN_DA_THAY_DOI", thongDiep = "Quyền của tài khoản đã thay đổi; vui lòng đăng nhập lại." }
                    : new { maLoi = "KHONG_DU_QUYEN",   thongDiep = "Bạn không có quyền thực hiện thao tác này." };
                await ctx.Response.WriteAsync(System.Text.Json.JsonSerializer.Serialize(payload));
            }
        };
    });

// ── 4. Phân quyền (Authorization) ─────────────────────────────────────────────
// Cấu hình các chính sách (Policy) dựa trên Roles
builder.Services.AddAuthorization(opt =>
{
    // v2 §P5 — gỡ "AdminOnly"/"StaffOrAdmin" (role-based hard-coded); controller đã migrate sang
    // [RequirePermission] (xem DomainConstants.Permissions.*). Giữ "CustomerOnly" cho endpoint chỉ dành KH.
    opt.AddPolicy("CustomerOnly", p => p.RequireRole("KhachHang"));
});

// ── 5. CORS (Dành cho React Frontend) ─────────────────────────────────────────
// Cấu hình cho phép các domain của React truy cập API
var allowedOrigins = new List<string>
{
    "http://localhost:8443",
    "http://127.0.0.1:8443",
    "http://localhost:5173",
    "http://localhost:3000",
    "https://*.vercel.app"   // Vercel preview & production deployments
};
var extraOrigins = builder.Configuration["AllowedOrigins"];
if (!string.IsNullOrWhiteSpace(extraOrigins))
    allowedOrigins.AddRange(extraOrigins.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries));

builder.Services.AddCors(opt =>
    opt.AddPolicy("ReactApp", p =>
        p.WithOrigins([.. allowedOrigins])
        .SetIsOriginAllowedToAllowWildcardSubdomains()
        .AllowAnyMethod()
        .AllowAnyHeader()
        .AllowCredentials()
    ));

// ── 6. Application Services (Dependency Injection) ────────────────────────────
// Bỏ comment khi hoàn thành từng Task tương ứng theo Plan
// builder.Services.AddScoped<IXacThucService, XacThucService>();
// W6-T1 (Thanh Tùng): Quản lý chính sách theo phiên bản + selector dùng chung
builder.Services.AddScoped<IChinhSachService, ChinhSachService>();

// feat/ROLE_Adjustment: Identity (chỉ dùng AspNetRoles/AspNetRoleClaims) + phân quyền động
builder.Services.AddIdentityCore<Microsoft.AspNetCore.Identity.IdentityUser<long>>()
    .AddRoles<Microsoft.AspNetCore.Identity.IdentityRole<long>>()
    .AddEntityFrameworkStores<ApplicationDbContext>();
builder.Services.AddScoped<IPermissionService, PermissionService>();
builder.Services.AddSingleton<Microsoft.AspNetCore.Authorization.IAuthorizationHandler, GearGo.Helpers.Authorization.PermissionAuthorizationHandler>();
builder.Services.AddSingleton<Microsoft.AspNetCore.Authorization.IAuthorizationPolicyProvider, GearGo.Helpers.Authorization.PermissionPolicyProvider>();
builder.Services.AddScoped<IDanhMucService, DanhMucService>();
builder.Services.AddScoped<ISanPhamService, SanPhamService>();
builder.Services.AddScoped<IKhaDungService, KhaDungService>();
builder.Services.AddScoped<IGioThueService, GioThueService>();
builder.Services.AddScoped<IDonThueService, DonThueService>();
builder.Services.AddScoped<IThanhToanService, ThanhToanService>();
builder.Services.AddScoped<IQuaHanService, QuaHanService>();
builder.Services.AddScoped<IKhuyenMaiService, KhuyenMaiService>();
builder.Services.AddScoped<IBanGiaoService, BanGiaoService>();
// W3 — Thanh Tùng: hồ sơ, truy vấn đơn, lịch sử, thông báo
builder.Services.AddScoped<IHoSoService, HoSoService>();
builder.Services.AddScoped<ITruyVanDonThueService, TruyVanDonThueService>();
builder.Services.AddScoped<IPhuPhiService, PhuPhiService>(); // W4-T3 Kiện Minh
builder.Services.AddScoped<IDoiSoatService, DoiSoatService>(); // W4-T4 Kim Xuyến
builder.Services.AddScoped<ILichSuNghiepVuService, LichSuNghiepVuService>();
builder.Services.AddScoped<INhatKyService, NhatKyService>();
builder.Services.AddScoped<IThongBaoService, ThongBaoService>();
// W4 — Thanh Tùng: hoàn tiền dùng chung, hủy đơn
builder.Services.AddSingleton(TimeProvider.System);
builder.Services.AddSingleton(builder.Configuration.GetSection(GearGo.Integrations.Payments.MockRefundGatewayOptions.Section)
    .Get<GearGo.Integrations.Payments.MockRefundGatewayOptions>() ?? new GearGo.Integrations.Payments.MockRefundGatewayOptions());
// Gateway hoàn giả lập cho môi trường phát triển; thay bằng adapter cổng thật khi tích hợp.
builder.Services.AddSingleton<GearGo.Integrations.Payments.IRefundGateway, GearGo.Integrations.Payments.MockRefundGateway>();
builder.Services.AddScoped<IHoanTienService, HoanTienService>();
builder.Services.AddScoped<IHuyDonService, HuyDonService>();
builder.Services.AddHostedService<HoanTienDoiChieuJob>();

builder.Services.AddHostedService<DonThueExpirationJob>();
builder.Services.AddScoped<IBaoGiaService, BaoGiaService>();
// Bật lại khi thêm AutoMapper package
// builder.Services.AddAutoMapper(typeof(Program));

// ==============================================================================
builder.Services.AddMemoryCache();
builder.Services.AddScoped<IJwtService, JwtService>();
builder.Services.AddScoped<IXacThucService, XacThucService>();
builder.Services.AddScoped<INhaCungCapService, NhaCungCapService>();
builder.Services.AddScoped<IPhieuNhapService, PhieuNhapService>();
builder.Services.AddScoped<INhapKhoService, NhapKhoService>();
builder.Services.AddScoped<IThietBiService, ThietBiService>();
builder.Services.AddScoped<IChuanBiDonService, ChuanBiDonService>(); // W3-T7 Kim Xuyến
builder.Services.AddScoped<IPhanCongThietBiService, PhanCongThietBiService>();
builder.Services.AddScoped<IAdminSanPhamService, AdminSanPhamService>();
builder.Services.AddScoped<IAdminDanhMucService, AdminDanhMucService>();
builder.Services.AddScoped<IBaoTriService, BaoTriService>();
builder.Services.AddScoped<INhanTraService, NhanTraService>();
builder.Services.AddScoped<ITruyVanNhanTraService, TruyVanNhanTraService>();
builder.Services.AddScoped<IInspectionStrategy, PassInspectionStrategy>();
builder.Services.AddScoped<IInspectionStrategy, CleaningInspectionStrategy>();
builder.Services.AddScoped<IInspectionStrategy, DamageInspectionStrategy>();
builder.Services.AddScoped<IInspectionStrategy, LostInspectionStrategy>();
builder.Services.AddScoped<IInspectionStrategyFactory, InspectionStrategyFactory>();
builder.Services.AddScoped<IDeviceConflictDetector, DeviceConflictDetector>();
builder.Services.AddScoped<IVongDoiThietBiService, VongDoiThietBiService>();
builder.Services.AddScoped<IBaoCaoVanHanhService, BaoCaoVanHanhService>();

// ── W5-T6 & W5-T8 (Kiện Minh): Đánh giá sản phẩm, Kiểm duyệt và Hàng chờ thông báo ──
builder.Services.AddScoped<IDanhGiaService, DanhGiaService>();
builder.Services.AddSingleton<GearGo.Integrations.Notifications.IEmailNotificationAdapter, GearGo.Integrations.Notifications.EmailNotificationAdapter>();
builder.Services.AddScoped<IGuiThongBaoService, GuiThongBaoService>();
builder.Services.AddHostedService<ThongBaoJob>();

// ── W5-T4 & W5-T5 (Minh Tú): Quản trị kho, Kiểm kê, Khả dụng và Điều chỉnh kho ──
builder.Services.AddScoped<IKhoService, KhoService>();
builder.Services.AddScoped<IDieuChinhKhoService, DieuChinhKhoService>();

// ── W6-T6 (Minh Tú): Báo cáo nhập hàng, kho và bảo trì ──
builder.Services.AddScoped<IBaoCaoKhoService, BaoCaoKhoService>();

// ── W6-T5 (Kim Xuyến): Báo cáo tài chính và số dư cần xử lý ──
builder.Services.AddScoped<IBaoCaoTaiChinhService, BaoCaoTaiChinhService>();

// ── HTTP client & HttpContext dùng chung (Email n8n, Nhật ký hoạt động) ──
builder.Services.AddHttpClient();
builder.Services.AddHttpContextAccessor();

// ── W5-T1 (Thanh Tùng): Quản trị tài khoản & nhân viên ──
builder.Services.AddScoped<IQuanTriTaiKhoanService, QuanTriTaiKhoanService>();
builder.Services.AddScoped<INhanVienService, NhanVienService>();

// ── W6-T2 & W6-T3 (Kiện Minh): Quản trị khuyến mãi & Kiểm soát áp mã ──
builder.Services.AddScoped<IQuanTriKhuyenMaiService, QuanTriKhuyenMaiService>();

// ── TASK-05 & Chatbot Hybrid: Backend Proxy + Live Catalog (n8n RAG + Gemini động + SEC-01/02/05/08) ──
builder.Services.Configure<GearGo.Configuration.ChatbotOptions>(opt =>
{
    builder.Configuration.GetSection(GearGo.Configuration.ChatbotOptions.Section).Bind(opt);
    // Cho phép ghi đè qua biến môi trường phẳng theo .env.example (ưu tiên env nếu đã khai báo)
    var envWebhook = Environment.GetEnvironmentVariable("CHATBOT_WEBHOOK_URL");
    if (!string.IsNullOrWhiteSpace(envWebhook))
        opt.ChatWebhookUrl = envWebhook.Trim();
    var envReingestWebhook = Environment.GetEnvironmentVariable("CHATBOT_REINGEST_WEBHOOK_URL");
    if (!string.IsNullOrWhiteSpace(envReingestWebhook))
        opt.ReingestWebhookUrl = envReingestWebhook.Trim();
    var envApiKey = Environment.GetEnvironmentVariable("CHATBOT_N8N_API_KEY");
    if (!string.IsNullOrWhiteSpace(envApiKey))
        opt.ApiKey = envApiKey.Trim();
});
builder.Services.AddSingleton<IChatbotRateLimiter, ChatbotRateLimiter>();
builder.Services.AddScoped<IChatbotCatalogService, ChatbotCatalogService>();
builder.Services.AddHttpClient<IChatbotProxyService, ChatbotProxyService>();

var app = builder.Build();


// Tự động áp dụng Migration vào database nếu chưa có
using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
    db.Database.Migrate();
    await DbSeeder.SeedAllAsync(db);
}

// v2 §8.4 — cảnh báo orphan RoleClaims (ClaimValue không nằm trong Permissions.All).
// Chạy sau migrate+seed, ở startup; không chặn boot, chỉ log Warning để team RBAC sửa.
using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
    var logger = scope.ServiceProvider.GetRequiredService<ILogger<Program>>();
    var catalog = GearGo.Helpers.DomainConstants.Permissions.All.ToHashSet(StringComparer.Ordinal);
    var claimValues = await db.RoleClaims.AsNoTracking()
        .Where(c => c.ClaimType == GearGo.Helpers.DomainConstants.Permissions.Type)
        .Select(c => c.ClaimValue!)
        .ToListAsync();
    var invalid = claimValues.Where(v => !catalog.Contains(v)).Distinct().ToList();
    if (invalid.Count > 0)
        logger.LogWarning("Phát hiện {Count} ClaimValue orphan trong AspNetRoleClaims (không thuộc Permissions.All): {Values}",
            invalid.Count, string.Join(", ", invalid));
}

// v2 §8.6 — sanity check: mọi action có [RequirePermission] KHÔNG được cùng lúc có [AllowAnonymous].
// [AllowAnonymous] override [Authorize] thầm lặng → sẽ tạo lỗ hổng bảo mật nếu lọt lên prod.
using (var scope = app.Services.CreateScope())
{
    var logger = scope.ServiceProvider.GetRequiredService<ILogger<Program>>();
    var controllerTypes = typeof(Program).Assembly.GetTypes()
        .Where(t => typeof(Microsoft.AspNetCore.Mvc.ControllerBase).IsAssignableFrom(t));
    var violations = new List<string>();
    foreach (var t in controllerTypes)
    {
        var methods = t.GetMethods(System.Reflection.BindingFlags.Public
            | System.Reflection.BindingFlags.Instance
            | System.Reflection.BindingFlags.DeclaredOnly);
        foreach (var m in methods)
        {
            var hasPerm = m.GetCustomAttributes(typeof(GearGo.Helpers.Authorization.RequirePermissionAttribute), true).Any();
            var hasAnon = m.GetCustomAttributes(typeof(Microsoft.AspNetCore.Authorization.AllowAnonymousAttribute), true).Any();
            if (hasPerm && hasAnon) violations.Add($"{t.Name}.{m.Name}");
        }
    }
    if (violations.Count > 0)
    {
        logger.LogError("v2 §8.6 VI PHẠM: {Count} action có cả [AllowAnonymous] và [RequirePermission]: {List}",
            violations.Count, string.Join(", ", violations));
    }
}

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI(); // Sinh ra giao diện web để test API
}
else
{
    app.UseHsts();
    app.UseHttpsRedirection();
}

 app.UseMiddleware<GearGo.Middleware.ExceptionHandlingMiddleware>();

// RC-1 / [SP-03] + [SEC-07]: phục vụ ảnh upload tại /uploads/* kèm X-Content-Type-Options: nosniff chống MIME sniffing.
app.UseStaticFiles(new StaticFileOptions
{
    OnPrepareResponse = ctx =>
    {
        if (ctx.Context.Request.Path.StartsWithSegments("/uploads", StringComparison.OrdinalIgnoreCase))
        {
            ctx.Context.Response.Headers["X-Content-Type-Options"] = "nosniff";
        }
    }
});

// CORS phải đặt trước Authentication & Authorization
app.UseCors("ReactApp");

app.UseAuthentication(); // Kích hoạt middleware Xác thực (JWT)
app.UseAuthorization();  // Kích hoạt middleware Phân quyền

// Khai báo các route cho API Controllers
app.MapControllers();

// Endpoint mẫu để kiểm tra backend đã chạy thành công chưa
app.MapGet("/", () => new
{
    message = "GearGo backend is running",
    testEndpoint = "/api/test"
});

app.MapGet("/health", () => Results.Ok(new
{
    status = "healthy",
    service = "geargo-api",
    timestampUtc = DateTime.UtcNow
}));

app.MapGet("/api/test", () => new {
    message = "Backend API is running thành công cho React!",
    timestamp = DateTime.Now
});

app.Run();

// Cho phép WebApplicationFactory<Program> trong tests/GearGo.Tests truy cập entry point.
public partial class Program { }

/// <summary>
/// Chuẩn hóa DateTime Kind=Unspecified (đọc từ PostgreSQL) sang UTC khi serialize JSON
/// để trình duyệt khách hàng không hiểu nhầm là giờ địa phương.
/// </summary>
file sealed class UtcDateTimeJsonConverter : System.Text.Json.Serialization.JsonConverter<DateTime>
{
    public override DateTime Read(ref System.Text.Json.Utf8JsonReader reader, Type typeToConvert, System.Text.Json.JsonSerializerOptions options)
        => reader.GetDateTime();

    public override void Write(System.Text.Json.Utf8JsonWriter writer, DateTime value, System.Text.Json.JsonSerializerOptions options)
    {
        var utc = value.Kind == DateTimeKind.Unspecified
            ? DateTime.SpecifyKind(value, DateTimeKind.Utc)
            : value.ToUniversalTime();
        writer.WriteStringValue(utc);
    }
}

file sealed class UtcNullableDateTimeJsonConverter : System.Text.Json.Serialization.JsonConverter<DateTime?>
{
    public override DateTime? Read(ref System.Text.Json.Utf8JsonReader reader, Type typeToConvert, System.Text.Json.JsonSerializerOptions options)
        => reader.TokenType == System.Text.Json.JsonTokenType.Null ? null : reader.GetDateTime();

    public override void Write(System.Text.Json.Utf8JsonWriter writer, DateTime? value, System.Text.Json.JsonSerializerOptions options)
    {
        if (!value.HasValue) { writer.WriteNullValue(); return; }
        var utc = value.Value.Kind == DateTimeKind.Unspecified
            ? DateTime.SpecifyKind(value.Value, DateTimeKind.Utc)
            : value.Value.ToUniversalTime();
        writer.WriteStringValue(utc);
    }
}
