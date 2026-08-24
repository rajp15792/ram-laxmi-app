// Ram Laxmi Agriculture Services & Kamgar Portal
// Main Frontend Application Logic

const app = {
  state: {
    view: 'landing', // 'landing' | 'owner-login' | 'employee-login' | 'owner-portal' | 'employee-portal'
    token: localStorage.getItem('ram_laxmi_token') || null,
    user: JSON.parse(localStorage.getItem('ram_laxmi_user') || 'null'),
    ownerTab: 'dashboard', // 'dashboard' | 'staff' | 'attendance' | 'advances' | 'clients' | 'company'
    selectedMonth: new Date().toISOString().substring(0, 7), // YYYY-MM
    selectedDate: new Date().toISOString().split('T')[0], // YYYY-MM-DD
    activeWorkerModalId: null,
    cameraStream: null,
    capturedSelfieBlob: null,
    company: null,
    deferredInstallPrompt: null,
    gpsLocation: null
  },

  // API helper with authentication token
  async api(endpoint, options = {}) {
    const headers = options.headers || {};
    if (this.state.token) {
      headers['Authorization'] = `Bearer ${this.state.token}`;
    }
    if (!(options.body instanceof FormData) && !headers['Content-Type']) {
      headers['Content-Type'] = 'application/json';
    }

    try {
      const res = await fetch(`/api${endpoint}`, {
        ...options,
        headers
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Something went wrong');
      }
      return data;
    } catch (err) {
      this.showToast(err.message, 'error');
      throw err;
    }
  },

  // Toast Notifications
  showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const toast = document.createElement('div');
    const bgColors = {
      success: 'bg-emerald-600 border-emerald-400 text-white',
      error: 'bg-rose-600 border-rose-400 text-white',
      info: 'bg-slate-800 border-slate-600 text-slate-100',
      warning: 'bg-amber-600 border-amber-400 text-white'
    };

    const icons = {
      success: 'check-circle',
      error: 'alert-circle',
      info: 'info',
      warning: 'alert-triangle'
    };

    toast.className = `${bgColors[type] || bgColors.info} border px-4 py-3 rounded-xl shadow-xl flex items-center gap-3 animate-fadeIn pointer-events-auto text-sm font-medium`;
    toast.innerHTML = `
      <i data-lucide="${icons[type] || 'info'}" class="w-5 h-5 flex-shrink-0"></i>
      <span class="flex-1">${message}</span>
      <button onclick="this.parentElement.remove()" class="text-white/80 hover:text-white">&times;</button>
    `;
    container.appendChild(toast);
    lucide.createIcons();

    setTimeout(() => {
      toast.classList.add('opacity-0', 'transition-opacity');
      setTimeout(() => toast.remove(), 300);
    }, 4000);
  },

  // Initialize App
  async init() {
    this.renderHeader();
    await this.fetchCompanyInfo();

    // Check if previously logged in
    if (this.state.token && this.state.user) {
      if (this.state.user.role === 'owner') {
        this.navigate('owner-portal');
      } else if (this.state.user.role === 'employee') {
        this.navigate('employee-portal');
      } else {
        this.navigate('landing');
      }
    } else {
      this.navigate('landing');
    }
  },

  async fetchCompanyInfo() {
    try {
      const res = await fetch('/api/company');
      const data = await res.json();
      this.state.company = data.company;
    } catch (e) {
      console.warn('Could not load company info', e);
    }
  },

  // Navigation Controller
  navigate(view, tab = null) {
    // Stop any active camera stream if leaving
    this.stopCamera();

    this.state.view = view;
    if (tab) this.state.ownerTab = tab;

    this.renderHeader();
    this.renderView();
  },

  // Render Header section with login/logout status
  renderHeader() {
    const section = document.getElementById('header-auth-section');
    if (!section) return;

    if (this.state.user) {
      const isOwner = this.state.user.role === 'owner';
      section.innerHTML = `
        <div class="flex items-center gap-3">
          <div class="text-right hidden sm:block">
            <div class="text-xs font-semibold text-white">${this.state.user.name}</div>
            <div class="text-[10px] uppercase font-bold tracking-wider ${isOwner ? 'text-amber-400' : 'text-emerald-400'}">
              ${isOwner ? '👑 Owner / मालक' : '👷 Kamgar / कामगार'}
            </div>
          </div>
          <button onclick="app.logout()" class="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white text-xs font-medium flex items-center gap-1.5 transition-colors border border-slate-700">
            <i data-lucide="log-out" class="w-3.5 h-3.5"></i>
            <span>Logout</span>
          </button>
        </div>
      `;
    } else {
      section.innerHTML = `
        <div class="flex items-center gap-2">
          <button onclick="app.navigate('landing')" class="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white text-xs font-medium flex items-center gap-1 transition-colors border border-slate-700">
            <i data-lucide="home" class="w-3.5 h-3.5"></i>
            <span>Home</span>
          </button>
        </div>
      `;
    }
    lucide.createIcons();
  },

  // Render Current View
  renderView() {
    const container = document.getElementById('app-container');
    if (!container) return;

    switch (this.state.view) {
      case 'landing':
        this.renderLanding(container);
        break;
      case 'owner-login':
        this.renderOwnerLogin(container);
        break;
      case 'employee-login':
        this.renderEmployeeLogin(container);
        break;
      case 'owner-portal':
        this.renderOwnerPortal(container);
        break;
      case 'employee-portal':
        this.renderEmployeePortal(container);
        break;
      default:
        this.renderLanding(container);
    }
    this.renderMobileBottomNav();
    lucide.createIcons();
  },

  // Render Native Mobile App Bottom Navigation Bar
  renderMobileBottomNav() {
    const nav = document.getElementById('mobile-bottom-nav-container');
    if (!nav) return;

    if (this.state.view === 'owner-portal') {
      nav.classList.remove('hidden');
      const tab = this.state.ownerTab;
      nav.innerHTML = `
        <button onclick="app.switchOwnerTab('dashboard')" class="nav-item ${tab === 'dashboard' ? 'active' : ''}">
          <i data-lucide="layout-dashboard" class="w-5 h-5"></i>
          <span>Dashboard</span>
        </button>
        <button onclick="app.switchOwnerTab('staff')" class="nav-item ${tab === 'staff' ? 'active' : ''}">
          <i data-lucide="users" class="w-5 h-5"></i>
          <span>Staff</span>
        </button>
        <button onclick="app.switchOwnerTab('attendance')" class="nav-item ${tab === 'attendance' ? 'active' : ''}">
          <i data-lucide="calendar-check" class="w-5 h-5"></i>
          <span>Attendance</span>
        </button>
        <button onclick="app.switchOwnerTab('advances')" class="nav-item ${tab === 'advances' ? 'active' : ''}">
          <i data-lucide="banknote" class="w-5 h-5"></i>
          <span>Advances</span>
        </button>
        <button onclick="app.switchOwnerTab('clients')" class="nav-item ${tab === 'clients' ? 'active' : ''}">
          <i data-lucide="tractor" class="w-5 h-5"></i>
          <span>Clients</span>
        </button>
      `;
    } else if (this.state.view === 'employee-portal') {
      nav.classList.remove('hidden');
      nav.innerHTML = `
        <button onclick="app.openSelfieCameraModal()" class="nav-item active text-emerald-400">
          <i data-lucide="camera" class="w-5 h-5 text-emerald-400"></i>
          <span>Take Selfie</span>
        </button>
        <button onclick="window.scrollTo({top: 400, behavior: 'smooth'})" class="nav-item">
          <i data-lucide="calendar" class="w-5 h-5"></i>
          <span>Calendar</span>
        </button>
        <button onclick="app.loadEmployeeCalendarData()" class="nav-item">
          <i data-lucide="refresh-cw" class="w-5 h-5"></i>
          <span>Refresh</span>
        </button>
        <button onclick="app.logout()" class="nav-item text-rose-400">
          <i data-lucide="log-out" class="w-5 h-5 text-rose-400"></i>
          <span>Logout</span>
        </button>
      `;
    } else {
      nav.classList.add('hidden');
    }
  },

  // ==========================================
  // VIEW: LANDING PAGE
  // ==========================================
  renderLanding(container) {
    const company = this.state.company || {
      company_name: 'Ram Laxmi Agriculture Services',
      marathi_name: 'राम लक्ष्मी कृषी सेवा',
      owner_name: 'Rohit',
      contact_phone: '+91 98765 43210',
      address: 'Near APMC Market, Agriculture Hub, Maharashtra, India',
      services: 'Tractor Services, Crop Harvesting, Labor Contracting, Drip Irrigation & Farm Machinery'
    };

    container.innerHTML = `
      <div class="flex-1 flex flex-col justify-center max-w-5xl mx-auto w-full py-6 animate-fadeIn">
        <!-- Hero Header -->
        <div class="text-center mb-10">
          <div class="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-brand-950/80 border border-brand-700/50 text-brand-300 text-xs font-semibold mb-4 shadow-sm">
            <i data-lucide="wheat" class="w-4 h-4 text-emerald-400"></i>
            <span>कृषी व कामगार व्यवस्थापन प्रणाली | Agriculture & Staff Portal</span>
          </div>
          <h1 class="text-3xl sm:text-5xl font-heading font-extrabold text-white tracking-tight leading-tight">
            ${company.company_name}
          </h1>
          <p class="text-lg sm:text-xl text-emerald-400 font-medium mt-1">${company.marathi_name || 'राम लक्ष्मी कृषी सेवा'}</p>
          <p class="text-sm sm:text-base text-slate-400 max-w-2xl mx-auto mt-3">
            Digital Workplace & Attendance Management System with live selfie check-in, automatic salary & advance deduction, staff records, and client management.
          </p>

          <!-- 📲 1-Tap Mobile App Install Banner -->
          <div class="mt-5 flex items-center justify-center gap-3">
            <button onclick="app.promptInstallPWA()" class="py-2.5 px-5 rounded-2xl bg-gradient-to-r from-brand-600 via-emerald-500 to-teal-500 hover:from-brand-500 text-white font-bold text-xs sm:text-sm flex items-center gap-2 shadow-lg shadow-brand-500/25 border border-brand-400/40 transition-all">
              <i data-lucide="download" class="w-4 h-4"></i>
              <span>📲 Install Android App / ॲप इन्स्टॉल करा</span>
            </button>
          </div>
        </div>

        <!-- Two Login Cards -->
        <div class="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8 mb-12">
          
          <!-- 1. Owner Portal Card -->
          <div class="relative group bg-gradient-to-b from-slate-800/90 to-slate-900/90 border-2 border-slate-700 hover:border-amber-500/60 rounded-3xl p-6 sm:p-8 shadow-2xl transition-all duration-300 hover:shadow-amber-500/10 flex flex-col justify-between">
            <div class="absolute top-4 right-4 px-3 py-1 rounded-full bg-amber-950/80 border border-amber-700/50 text-amber-300 text-xs font-bold flex items-center gap-1.5">
              <i data-lucide="crown" class="w-3.5 h-3.5"></i>
              <span>मालक / Owner</span>
            </div>
            
            <div>
              <div class="w-14 h-14 rounded-2xl bg-amber-500/20 text-amber-400 border border-amber-500/30 flex items-center justify-center mb-6">
                <i data-lucide="shield-check" class="w-7 h-7"></i>
              </div>
              <h2 class="text-2xl font-heading font-bold text-white mb-2">
                Ram Laxmi Agriculture Services
              </h2>
              <p class="text-xs font-medium text-amber-400/90 mb-4">Owner Login Portal (ID: Rohit)</p>
              <ul class="space-y-2.5 text-xs sm:text-sm text-slate-300 mb-6">
                <li class="flex items-center gap-2">
                  <i data-lucide="check" class="w-4 h-4 text-amber-400"></i>
                  <span>Small Live Dashboard: Count workers on site</span>
                </li>
                <li class="flex items-center gap-2">
                  <i data-lucide="check" class="w-4 h-4 text-amber-400"></i>
                  <span>Review & Approve Live Selfie Attendance</span>
                </li>
                <li class="flex items-center gap-2">
                  <i data-lucide="check" class="w-4 h-4 text-amber-400"></i>
                  <span>Manage Staff, Manual Attendance & Calendar (Green/Red)</span>
                </li>
                <li class="flex items-center gap-2">
                  <i data-lucide="check" class="w-4 h-4 text-amber-400"></i>
                  <span>Advance Payment Tracking & Auto-Deduction</span>
                </li>
                <li class="flex items-center gap-2">
                  <i data-lucide="check" class="w-4 h-4 text-amber-400"></i>
                  <span>Client & Project Contract Management</span>
                </li>
              </ul>
            </div>

            <button onclick="app.navigate('owner-login')" class="w-full py-3.5 px-6 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-bold text-sm sm:text-base flex items-center justify-center gap-2 shadow-lg shadow-amber-500/20 transition-all">
              <span>Login as Owner (Rohit)</span>
              <i data-lucide="arrow-right" class="w-4 h-4"></i>
            </button>
          </div>

          <!-- 2. Employee Portal Card -->
          <div class="relative group bg-gradient-to-b from-slate-800/90 to-slate-900/90 border-2 border-slate-700 hover:border-brand-500/60 rounded-3xl p-6 sm:p-8 shadow-2xl transition-all duration-300 hover:shadow-brand-500/10 flex flex-col justify-between">
            <div class="absolute top-4 right-4 px-3 py-1 rounded-full bg-brand-950/80 border border-brand-700/50 text-brand-300 text-xs font-bold flex items-center gap-1.5">
              <i data-lucide="users" class="w-3.5 h-3.5"></i>
              <span>कामगार / Employee</span>
            </div>
            
            <div>
              <div class="w-14 h-14 rounded-2xl bg-brand-500/20 text-brand-400 border border-brand-500/30 flex items-center justify-center mb-6">
                <i data-lucide="smartphone" class="w-7 h-7"></i>
              </div>
              <h2 class="text-2xl font-heading font-bold text-white mb-2">
                Ram laxmi Kamgar login
              </h2>
              <p class="text-xs font-medium text-emerald-400/90 mb-4">Employee Mobile Attendance & Salary App</p>
              <ul class="space-y-2.5 text-xs sm:text-sm text-slate-300 mb-6">
                <li class="flex items-center gap-2">
                  <i data-lucide="check" class="w-4 h-4 text-brand-400"></i>
                  <span>Workplace Selfie Upload for Daily Attendance</span>
                </li>
                <li class="flex items-center gap-2">
                  <i data-lucide="check" class="w-4 h-4 text-brand-400"></i>
                  <span>Instant notification to Owner for approval</span>
                </li>
                <li class="flex items-center gap-2">
                  <i data-lucide="check" class="w-4 h-4 text-brand-400"></i>
                  <span>Check Salary, Days Worked & Pay Rates</span>
                </li>
                <li class="flex items-center gap-2">
                  <i data-lucide="check" class="w-4 h-4 text-brand-400"></i>
                  <span>View Advance Payment & Auto Deductions</span>
                </li>
                <li class="flex items-center gap-2">
                  <i data-lucide="check" class="w-4 h-4 text-brand-400"></i>
                  <span>Monthly Attendance Calendar with Green/Red status</span>
                </li>
              </ul>
            </div>

            <button onclick="app.navigate('employee-login')" class="w-full py-3.5 px-6 rounded-xl bg-gradient-to-r from-brand-600 to-emerald-500 hover:from-brand-500 hover:to-emerald-400 text-white font-bold text-sm sm:text-base flex items-center justify-center gap-2 shadow-lg shadow-brand-500/20 transition-all">
              <span>Ram laxmi Kamgar login</span>
              <i data-lucide="arrow-right" class="w-4 h-4"></i>
            </button>
          </div>

        </div>

        <!-- Company Details Footer Banner -->
        <div class="bg-slate-950/60 border border-slate-800 rounded-2xl p-5 sm:p-6 text-slate-300 text-xs sm:text-sm grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div class="flex items-start gap-3">
            <div class="p-2 rounded-lg bg-slate-900 text-emerald-400 border border-slate-800">
              <i data-lucide="user" class="w-4 h-4"></i>
            </div>
            <div>
              <p class="text-xs text-slate-400 font-semibold uppercase">Proprietor / मालक</p>
              <p class="text-white font-medium text-sm">${company.owner_name || 'Rohit'}</p>
            </div>
          </div>

          <div class="flex items-start gap-3">
            <div class="p-2 rounded-lg bg-slate-900 text-amber-400 border border-slate-800">
              <i data-lucide="phone" class="w-4 h-4"></i>
            </div>
            <div>
              <p class="text-xs text-slate-400 font-semibold uppercase">Contact / संपर्क</p>
              <p class="text-white font-medium text-sm">${company.contact_phone || '+91 98765 43210'}</p>
            </div>
          </div>

          <div class="flex items-start gap-3">
            <div class="p-2 rounded-lg bg-slate-900 text-sky-400 border border-slate-800">
              <i data-lucide="map-pin" class="w-4 h-4"></i>
            </div>
            <div>
              <p class="text-xs text-slate-400 font-semibold uppercase">Address / पत्ता</p>
              <p class="text-slate-300 text-xs">${company.address || 'Near APMC Market, Agriculture Hub, Maharashtra'}</p>
            </div>
          </div>
        </div>

      </div>
    `;
  },

  // ==========================================
  // VIEW: OWNER LOGIN
  // ==========================================
  renderOwnerLogin(container) {
    container.innerHTML = `
      <div class="flex-1 flex flex-col justify-center items-center max-w-md mx-auto w-full py-8 animate-fadeIn">
        
        <!-- Back Button -->
        <div class="w-full mb-4">
          <button onclick="app.navigate('landing')" class="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-white px-3 py-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-800 transition-colors">
            <i data-lucide="arrow-left" class="w-4 h-4"></i>
            <span>Back to Home</span>
          </button>
        </div>

        <div class="w-full bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-2xl">
          <div class="text-center mb-6">
            <div class="w-12 h-12 rounded-2xl bg-amber-500/20 text-amber-400 border border-amber-500/30 flex items-center justify-center mx-auto mb-3">
              <i data-lucide="shield-check" class="w-6 h-6"></i>
            </div>
            <h2 class="text-xl sm:text-2xl font-heading font-bold text-white">
              Ram Laxmi Agriculture Services
            </h2>
            <p class="text-xs font-semibold text-amber-400 mt-0.5">Owner Management Login</p>
            <p class="text-xs text-slate-400 mt-2">Enter your Owner credentials to manage staff, selfies, attendance, advances & clients.</p>
          </div>

          <form onsubmit="app.handleOwnerLogin(event)" class="space-y-4">
            <div>
              <label class="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">Owner User ID</label>
              <div class="relative">
                <i data-lucide="user" class="w-4 h-4 text-slate-500 absolute left-3.5 top-3.5"></i>
                <input type="text" id="owner-username" placeholder="Enter Owner ID" required
                  class="w-full pl-10 pr-4 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-white placeholder-slate-500 text-sm focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500">
              </div>
            </div>

            <div>
              <label class="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">Password</label>
              <div class="relative">
                <i data-lucide="lock" class="w-4 h-4 text-slate-500 absolute left-3.5 top-3.5"></i>
                <input type="password" id="owner-password" placeholder="Enter Password" required
                  class="w-full pl-10 pr-4 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-white placeholder-slate-500 text-sm focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500">
              </div>
            </div>

            <button type="submit" id="owner-login-btn" class="w-full py-3 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-bold text-sm shadow-lg shadow-amber-500/20 transition-all flex items-center justify-center gap-2 mt-2">
              <span>Sign In to Owner Dashboard</span>
              <i data-lucide="arrow-right" class="w-4 h-4"></i>
            </button>
          </form>

          <div class="mt-6 pt-4 border-t border-slate-800/80 text-center">
            <p class="text-xs text-slate-400">Are you a worker? <button onclick="app.navigate('employee-login')" class="text-emerald-400 hover:underline font-semibold">Switch to Kamgar Login</button></p>
          </div>
        </div>
      </div>
    `;
  },

  async handleOwnerLogin(e) {
    e.preventDefault();
    const btn = document.getElementById('owner-login-btn');
    const username = document.getElementById('owner-username').value;
    const password = document.getElementById('owner-password').value;

    btn.disabled = true;
    btn.innerHTML = `<i data-lucide="loader-2" class="w-4 h-4 animate-spin"></i> Authenticating...`;
    lucide.createIcons();

    try {
      const data = await this.api('/auth/owner-login', {
        method: 'POST',
        body: JSON.stringify({ username, password })
      });

      this.state.token = data.token;
      this.state.user = data.user;
      localStorage.setItem('ram_laxmi_token', data.token);
      localStorage.setItem('ram_laxmi_user', JSON.stringify(data.user));

      this.showToast(`Welcome back, ${data.user.name}!`, 'success');
      this.navigate('owner-portal');
    } catch (err) {
      btn.disabled = false;
      btn.innerHTML = `<span>Sign In to Owner Dashboard</span> <i data-lucide="arrow-right" class="w-4 h-4"></i>`;
      lucide.createIcons();
    }
  },

  // ==========================================
  // VIEW: EMPLOYEE LOGIN ("Ram laxmi Kamgar login")
  // ==========================================
  renderEmployeeLogin(container) {
    container.innerHTML = `
      <div class="flex-1 flex flex-col justify-center items-center max-w-md mx-auto w-full py-8 animate-fadeIn">
        
        <!-- Back Button -->
        <div class="w-full mb-4">
          <button onclick="app.navigate('landing')" class="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-white px-3 py-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-800 transition-colors">
            <i data-lucide="arrow-left" class="w-4 h-4"></i>
            <span>Back to Home</span>
          </button>
        </div>

        <div class="w-full bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-2xl">
          <div class="text-center mb-6">
            <div class="w-12 h-12 rounded-2xl bg-brand-500/20 text-brand-400 border border-brand-500/30 flex items-center justify-center mx-auto mb-3">
              <i data-lucide="smartphone" class="w-6 h-6"></i>
            </div>
            <h2 class="text-xl sm:text-2xl font-heading font-bold text-white">
              Ram laxmi Kamgar login
            </h2>
            <p class="text-xs font-semibold text-emerald-400 mt-0.5">कामगार लॉगिन | Employee Portal</p>
            <p class="text-xs text-slate-400 mt-2">Enter your Registered Phone Number / ID and Password given by Owner Rohit.</p>
          </div>

          <form onsubmit="app.handleEmployeeLogin(event)" class="space-y-4">
            <div>
              <label class="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">Phone Number / Kamgar ID</label>
              <div class="relative">
                <i data-lucide="phone" class="w-4 h-4 text-slate-500 absolute left-3.5 top-3.5"></i>
                <input type="text" id="employee-username" placeholder="Enter Phone Number e.g. 9876543210" required
                  class="w-full pl-10 pr-4 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-white placeholder-slate-500 text-sm focus:outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500">
              </div>
            </div>

            <div>
              <label class="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">Password</label>
              <div class="relative">
                <i data-lucide="lock" class="w-4 h-4 text-slate-500 absolute left-3.5 top-3.5"></i>
                <input type="password" id="employee-password" placeholder="Enter Password" required
                  class="w-full pl-10 pr-4 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-white placeholder-slate-500 text-sm focus:outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500">
              </div>
            </div>

            <button type="submit" id="emp-login-btn" class="w-full py-3 rounded-xl bg-gradient-to-r from-brand-600 to-emerald-500 hover:from-brand-500 hover:to-emerald-400 text-white font-bold text-sm shadow-lg shadow-brand-500/20 transition-all flex items-center justify-center gap-2 mt-2">
              <span>Sign In to Kamgar Portal</span>
              <i data-lucide="arrow-right" class="w-4 h-4"></i>
            </button>
          </form>

          <div class="mt-6 pt-4 border-t border-slate-800/80 text-center">
            <p class="text-xs text-slate-400">Need credentials? Contact Owner <strong class="text-slate-300">Rohit</strong> to register your phone number.</p>
          </div>
        </div>
      </div>
    `;
  },

  async handleEmployeeLogin(e) {
    e.preventDefault();
    const btn = document.getElementById('emp-login-btn');
    const username = document.getElementById('employee-username').value;
    const password = document.getElementById('employee-password').value;

    btn.disabled = true;
    btn.innerHTML = `<i data-lucide="loader-2" class="w-4 h-4 animate-spin"></i> Authenticating...`;
    lucide.createIcons();

    try {
      const data = await this.api('/auth/employee-login', {
        method: 'POST',
        body: JSON.stringify({ username, password })
      });

      this.state.token = data.token;
      this.state.user = data.user;
      localStorage.setItem('ram_laxmi_token', data.token);
      localStorage.setItem('ram_laxmi_user', JSON.stringify(data.user));

      this.showToast(`Welcome ${data.user.name}!`, 'success');
      this.navigate('employee-portal');
    } catch (err) {
      btn.disabled = false;
      btn.innerHTML = `<span>Sign In to Kamgar Portal</span> <i data-lucide="arrow-right" class="w-4 h-4"></i>`;
      lucide.createIcons();
    }
  },

  logout() {
    this.state.token = null;
    this.state.user = null;
    localStorage.removeItem('ram_laxmi_token');
    localStorage.removeItem('ram_laxmi_user');
    this.showToast('Logged out successfully', 'info');
    this.navigate('landing');
  },

  // ==========================================
  // VIEW: EMPLOYEE PORTAL ("Ram laxmi Kamgar Portal")
  // ==========================================
  async renderEmployeePortal(container) {
    const user = this.state.user;
    if (!user || user.role !== 'employee') {
      this.navigate('employee-login');
      return;
    }

    container.innerHTML = `
      <div class="flex-1 flex flex-col gap-6 animate-fadeIn pb-12">
        
        <!-- Header Info Card with Back Button -->
        <div class="bg-gradient-to-r from-slate-900 to-slate-950 border border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div class="flex items-center gap-4">
            <div class="w-14 h-14 rounded-2xl bg-brand-500/20 text-brand-400 border border-brand-500/30 flex items-center justify-center flex-shrink-0 text-xl font-bold">
              ${user.name.charAt(0)}
            </div>
            <div>
              <div class="flex items-center gap-2">
                <h2 class="text-xl sm:text-2xl font-heading font-bold text-white">${user.name}</h2>
                <span class="px-2.5 py-0.5 rounded-full bg-emerald-950 border border-emerald-700/60 text-emerald-400 text-[11px] font-bold">Kamgar</span>
              </div>
              <p class="text-xs sm:text-sm text-slate-400 flex items-center gap-2 mt-0.5">
                <span><i data-lucide="briefcase" class="w-3.5 h-3.5 inline text-slate-500"></i> ${user.designation || 'Field Worker'}</span>
                <span>•</span>
                <span><i data-lucide="phone" class="w-3.5 h-3.5 inline text-slate-500"></i> ${user.phone || user.username}</span>
              </p>
            </div>
          </div>

          <div class="flex items-center gap-2 w-full sm:w-auto">
            <button onclick="app.navigate('landing')" class="flex-1 sm:flex-none px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors border border-slate-700">
              <i data-lucide="arrow-left" class="w-4 h-4"></i>
              <span>Back</span>
            </button>
            <button onclick="app.loadEmployeeCalendarData()" class="px-4 py-2 rounded-xl bg-brand-900/60 hover:bg-brand-800 text-brand-300 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors border border-brand-700/50">
              <i data-lucide="refresh-cw" class="w-4 h-4"></i>
              <span>Refresh</span>
            </button>
          </div>
        </div>

        <!-- 📸 KEY FEATURE: WORKPLACE SELFIE CHECK-IN CARD -->
        <div id="employee-selfie-card" class="bg-gradient-to-br from-slate-900 via-slate-900 to-slate-950 border-2 border-brand-500/40 rounded-3xl p-6 shadow-2xl relative overflow-hidden">
          <div class="flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div class="space-y-2 max-w-xl">
              <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-brand-950/90 border border-brand-600/50 text-emerald-400 text-xs font-bold">
                <i data-lucide="camera" class="w-3.5 h-3.5"></i>
                <span>Workplace Attendance Check-in | कामाच्या ठिकाणावरून सेल्फी</span>
              </div>
              <h3 class="text-xl sm:text-2xl font-heading font-bold text-white leading-snug">
                Upload Today's Workplace Selfie
              </h3>
              <p class="text-xs sm:text-sm text-slate-300">
                Take a selfie from your farm/workplace site. Once uploaded, it instantly notifies Owner <strong class="text-white">Rohit</strong> for attendance approval.
              </p>
            </div>

            <div class="w-full md:w-auto flex flex-col sm:flex-row items-center gap-3">
              <!-- Live Camera Button -->
              <button onclick="app.openSelfieCameraModal()" class="w-full sm:w-auto py-3.5 px-6 rounded-2xl bg-gradient-to-r from-brand-600 to-emerald-500 hover:from-brand-500 hover:to-emerald-400 text-white font-bold text-sm shadow-xl shadow-brand-500/25 flex items-center justify-center gap-2.5 transition-all">
                <i data-lucide="camera" class="w-5 h-5"></i>
                <span>Take Live Selfie</span>
              </button>

              <!-- File / Gallery Upload Fallback -->
              <label class="w-full sm:w-auto py-3.5 px-5 rounded-2xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-sm border border-slate-700 flex items-center justify-center gap-2 cursor-pointer transition-colors">
                <i data-lucide="upload" class="w-4 h-4"></i>
                <span>Select Photo</span>
                <input type="file" id="selfie-file-input" accept="image/*" capture="user" onchange="app.handleSelfieFileSelect(event)" class="hidden">
              </label>
            </div>
          </div>

          <!-- Today's Attendance Status Badge for this Worker -->
          <div id="today-worker-status-banner" class="mt-6 pt-4 border-t border-slate-800/80 flex items-center justify-between flex-wrap gap-2 text-xs">
            <span class="text-slate-400">Loading today's check-in status...</span>
          </div>
        </div>

        <!-- SALARY & ADVANCE SUMMARY METRICS -->
        <div id="worker-salary-metrics" class="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <!-- Injected dynamically -->
        </div>

        <!-- MONTHLY ATTENDANCE CALENDAR -->
        <div class="bg-slate-900 border border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xl space-y-6">
          <div class="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <h3 class="text-lg font-heading font-bold text-white flex items-center gap-2">
                <i data-lucide="calendar" class="w-5 h-5 text-brand-400"></i>
                <span>Monthly Attendance Calendar</span>
              </h3>
              <p class="text-xs text-slate-400">Color-coded daily attendance record for the selected month</p>
            </div>

            <!-- Month Selector -->
            <div class="flex items-center gap-2">
              <input type="month" id="worker-cal-month" value="${this.state.selectedMonth}" onchange="app.changeWorkerMonth(this.value)"
                class="px-3 py-1.5 bg-slate-950 border border-slate-800 rounded-xl text-white text-xs font-semibold focus:outline-none focus:border-brand-500">
            </div>
          </div>

          <!-- Calendar Legend -->
          <div class="flex flex-wrap items-center gap-3 sm:gap-6 text-xs text-slate-300 bg-slate-950/60 p-3 rounded-2xl border border-slate-800/80">
            <div class="flex items-center gap-2">
              <span class="w-4 h-4 rounded bg-emerald-500/20 border-2 border-emerald-500 inline-block"></span>
              <span>Present (हजर)</span>
            </div>
            <div class="flex items-center gap-2">
              <span class="w-4 h-4 rounded bg-rose-500/20 border-2 border-rose-500 inline-block"></span>
              <span>Absent (गैरहजर)</span>
            </div>
            <div class="flex items-center gap-2">
              <span class="w-4 h-4 rounded bg-amber-500/20 border-2 border-amber-500 inline-block"></span>
              <span>Half Day (अर्धा दिवस)</span>
            </div>
            <div class="flex items-center gap-2">
              <span class="w-4 h-4 rounded bg-blue-500/20 border-2 border-blue-500 inline-block"></span>
              <span>Selfie Pending Approval</span>
            </div>
          </div>

          <!-- Calendar Grid Container -->
          <div id="worker-calendar-grid" class="grid grid-cols-7 gap-2 sm:gap-3">
            <!-- Rendered dynamically -->
          </div>

          <!-- Advances Taken This Month Table -->
          <div class="mt-8 pt-6 border-t border-slate-800">
            <h4 class="text-sm font-heading font-bold text-white mb-3 flex items-center gap-2">
              <i data-lucide="receipt" class="w-4 h-4 text-amber-400"></i>
              <span>Advance Payments Received This Month (उचल रक्कम)</span>
            </h4>
            <div id="worker-advances-list" class="space-y-2">
              <!-- Injected dynamically -->
            </div>
          </div>
        </div>

      </div>
    `;

    this.loadEmployeeCalendarData();
  },

  async loadEmployeeCalendarData() {
    const user = this.state.user;
    if (!user) return;

    try {
      const data = await this.api(`/employees/${user.id}/calendar?month=${this.state.selectedMonth}`);
      this.renderEmployeeData(data);
    } catch (e) {
      console.error(e);
    }
  },

  renderEmployeeData(data) {
    const { employee, stats, salary, attendance, advances } = data;
    const todayStr = new Date().toISOString().split('T')[0];

    // 1. Update Today's Selfie Check-in Banner
    const todayRecord = attendance.find(a => a.date === todayStr);
    const banner = document.getElementById('today-worker-status-banner');
    if (banner) {
      if (todayRecord) {
        if (todayRecord.status === 'present') {
          banner.innerHTML = `
            <div class="flex items-center gap-2 text-emerald-400 font-semibold">
              <i data-lucide="check-circle" class="w-4 h-4"></i>
              <span>Today's Attendance: <strong>APPROVED AS PRESENT</strong> (Time: ${todayRecord.check_in_time || 'N/A'})</span>
            </div>
            ${todayRecord.selfie_url ? `<button onclick="app.previewImageModal('${todayRecord.selfie_url}')" class="text-xs text-brand-400 underline">View Uploaded Selfie</button>` : ''}
          `;
        } else if (todayRecord.status === 'half_day') {
          banner.innerHTML = `
            <div class="flex items-center gap-2 text-amber-400 font-semibold">
              <i data-lucide="clock" class="w-4 h-4"></i>
              <span>Today's Attendance: <strong>HALF DAY APPROVED</strong></span>
            </div>
          `;
        } else if (todayRecord.status === 'pending_approval') {
          banner.innerHTML = `
            <div class="flex items-center gap-2 text-blue-400 font-semibold">
              <i data-lucide="loader" class="w-4 h-4 animate-spin"></i>
              <span>Today's Selfie Submitted (${todayRecord.check_in_time || 'Just now'}) - <strong>Pending Owner Rohit's Approval</strong></span>
            </div>
            ${todayRecord.selfie_url ? `<button onclick="app.previewImageModal('${todayRecord.selfie_url}')" class="text-xs text-blue-400 underline">View Selfie</button>` : ''}
          `;
        } else if (todayRecord.status === 'rejected') {
          banner.innerHTML = `
            <div class="flex items-center gap-2 text-rose-400 font-semibold">
              <i data-lucide="x-circle" class="w-4 h-4"></i>
              <span>Today's Attendance: <strong>REJECTED / ABSENT</strong> (${todayRecord.note || 'No note'})</span>
            </div>
            <button onclick="app.openSelfieCameraModal()" class="text-xs text-emerald-400 underline">Retake Workplace Selfie</button>
          `;
        }
      } else {
        banner.innerHTML = `
          <div class="flex items-center gap-2 text-amber-300 font-medium">
            <i data-lucide="alert-circle" class="w-4 h-4"></i>
            <span>You have not marked today's attendance yet. Please take a workplace selfie above.</span>
          </div>
        `;
      }
    }

    // 2. Render Salary & Advance Metric Cards
    const metricsContainer = document.getElementById('worker-salary-metrics');
    if (metricsContainer) {
      metricsContainer.innerHTML = `
        <div class="bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-lg">
          <p class="text-xs text-slate-400 font-medium">Wage Rate / दर</p>
          <h4 class="text-xl sm:text-2xl font-bold text-white mt-1">₹${salary.rate}</h4>
          <p class="text-[11px] text-emerald-400 mt-0.5 capitalize">${salary.payType} payment</p>
        </div>

        <div class="bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-lg">
          <p class="text-xs text-slate-400 font-medium">Days Worked / हजर दिवस</p>
          <h4 class="text-xl sm:text-2xl font-bold text-white mt-1">${stats.effectiveWorkedDays} <span class="text-xs font-normal text-slate-400">Days</span></h4>
          <p class="text-[11px] text-emerald-400 mt-0.5">${stats.presentDays} Full, ${stats.halfDays} Half</p>
        </div>

        <div class="bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-lg">
          <p class="text-xs text-slate-400 font-medium">Advance Deducted / उचल</p>
          <h4 class="text-xl sm:text-2xl font-bold text-rose-400 mt-1">₹${salary.totalAdvance}</h4>
          <p class="text-[11px] text-slate-400 mt-0.5">Deducted from wages</p>
        </div>

        <div class="bg-gradient-to-br from-brand-950 to-slate-900 border-2 border-brand-500/50 rounded-2xl p-4 shadow-xl">
          <p class="text-xs text-brand-300 font-medium">Net Payable / शिल्लक पगार</p>
          <h4 class="text-xl sm:text-2xl font-extrabold text-emerald-400 mt-1">₹${salary.netPayable}</h4>
          <p class="text-[11px] text-slate-400 mt-0.5">Gross: ₹${salary.grossSalary}</p>
        </div>
      `;
    }

    // 3. Render Calendar Grid
    const calGrid = document.getElementById('worker-calendar-grid');
    if (calGrid) {
      calGrid.innerHTML = this.buildCalendarHtml(this.state.selectedMonth, attendance);
    }

    // 4. Render Advance List
    const advContainer = document.getElementById('worker-advances-list');
    if (advContainer) {
      if (!advances || advances.length === 0) {
        advContainer.innerHTML = `<p class="text-xs text-slate-500 italic">No advance payments taken in this month.</p>`;
      } else {
        advContainer.innerHTML = advances.map(adv => `
          <div class="flex items-center justify-between p-3 rounded-xl bg-slate-950 border border-slate-800 text-xs">
            <div class="flex items-center gap-3">
              <div class="w-8 h-8 rounded-lg bg-amber-500/10 text-amber-400 flex items-center justify-center font-bold">
                ₹
              </div>
              <div>
                <p class="font-semibold text-white">₹${adv.amount} (${adv.payment_mode || 'Cash'})</p>
                <p class="text-[11px] text-slate-400">${adv.date} • ${adv.notes || 'Advance'}</p>
              </div>
            </div>
            <span class="px-2.5 py-1 rounded-full bg-rose-950/80 border border-rose-800 text-rose-300 text-[10px] font-bold">
              Auto-Deducted
            </span>
          </div>
        `).join('');
      }
    }

    lucide.createIcons();
  },

  changeWorkerMonth(newMonth) {
    this.state.selectedMonth = newMonth;
    this.loadEmployeeCalendarData();
  },

  // Helper: Build Monthly Calendar HTML with Green/Red/Yellow/Blue date boxes
  buildCalendarHtml(monthStr, attendanceRecords = []) {
    const [year, month] = monthStr.split('-').map(Number);
    const firstDayIndex = new Date(year, month - 1, 1).getDay(); // 0 = Sun, 1 = Mon ...
    const totalDays = new Date(year, month, 0).getDate();
    const todayStr = new Date().toISOString().split('T')[0];

    const attMap = {};
    attendanceRecords.forEach(r => {
      attMap[r.date] = r;
    });

    const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    let html = '';

    // Day Header
    dayNames.forEach(d => {
      html += `<div class="text-center text-[11px] font-bold text-slate-400 py-1 uppercase">${d}</div>`;
    });

    // Empty lead cells
    for (let i = 0; i < firstDayIndex; i++) {
      html += `<div class="cal-day-box opacity-0 pointer-events-none"></div>`;
    }

    // Days 1..totalDays
    for (let day = 1; day <= totalDays; day++) {
      const dayFormatted = String(day).padStart(2, '0');
      const dateStr = `${year}-${String(month).padStart(2, '0')}-${dayFormatted}`;
      const record = attMap[dateStr];
      const isToday = dateStr === todayStr;

      let boxClass = 'cal-unmarked';
      let icon = '';
      let tooltip = 'No Record';

      if (record) {
        if (record.status === 'present') {
          boxClass = 'cal-present';
          icon = `<i data-lucide="check" class="w-3.5 h-3.5"></i>`;
          tooltip = `Present (${record.check_in_time || 'Marked'})`;
        } else if (record.status === 'absent') {
          boxClass = 'cal-absent';
          icon = `<i data-lucide="x" class="w-3.5 h-3.5"></i>`;
          tooltip = 'Absent';
        } else if (record.status === 'half_day') {
          boxClass = 'cal-half-day';
          icon = `<span class="text-[10px] font-bold">½</span>`;
          tooltip = 'Half Day';
        } else if (record.status === 'pending_approval') {
          boxClass = 'cal-pending';
          icon = `<i data-lucide="clock" class="w-3.5 h-3.5"></i>`;
          tooltip = 'Selfie Pending Approval';
        }
      }

      html += `
        <div class="cal-day-box ${boxClass} ${isToday ? 'cal-today-ring' : ''} cursor-pointer" title="${dateStr}: ${tooltip}">
          <span class="text-xs">${day}</span>
          ${icon ? `<div class="mt-0.5">${icon}</div>` : ''}
        </div>
      `;
    }

    return html;
  },

  // ==========================================
  // SELFIE CAMERA & IMAGE UPLOAD HANDLING
  // ==========================================
  openSelfieCameraModal() {
    const modal = document.getElementById('modal-container');
    const content = document.getElementById('modal-content');
    if (!modal || !content) return;

    content.innerHTML = `
      <div class="p-5 space-y-4">
        <div class="flex items-center justify-between border-b border-slate-800 pb-3">
          <div class="flex items-center gap-2 text-emerald-400 font-heading font-bold text-base">
            <i data-lucide="camera" class="w-5 h-5"></i>
            <span>Take Workplace Selfie</span>
          </div>
          <button onclick="app.closeModal()" class="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800">&times;</button>
        </div>

        <!-- Video Camera Viewport -->
        <div class="relative w-full aspect-square bg-black rounded-2xl overflow-hidden border border-slate-800 flex items-center justify-center">
          <video id="selfie-video" autoplay playsinline class="w-full h-full object-cover mirror-video"></video>
          <canvas id="selfie-canvas" class="hidden"></canvas>
          <img id="selfie-preview-img" class="hidden w-full h-full object-cover">
          
          <div id="camera-loading" class="absolute inset-0 flex flex-col items-center justify-center bg-slate-950 text-slate-400 gap-2">
            <i data-lucide="loader" class="w-6 h-6 animate-spin text-emerald-400"></i>
            <span class="text-xs">Starting Camera...</span>
          </div>
        </div>

        <div>
          <label class="block text-xs font-semibold text-slate-300 mb-1">Workplace Site Note (Optional)</label>
          <input type="text" id="selfie-note-input" placeholder="e.g. Field #4 Harvesting site" 
            class="w-full px-3.5 py-2 bg-slate-950 border border-slate-800 rounded-xl text-white placeholder-slate-500 text-xs focus:outline-none focus:border-brand-500">
        </div>

        <div class="flex items-center gap-3 pt-2">
          <button id="snap-btn" onclick="app.snapSelfie()" class="flex-1 py-3 rounded-xl bg-gradient-to-r from-brand-600 to-emerald-500 hover:from-brand-500 text-white font-bold text-sm shadow-lg shadow-brand-500/20 flex items-center justify-center gap-2">
            <i data-lucide="camera" class="w-4 h-4"></i>
            <span>Capture Photo</span>
          </button>
          <button id="retake-btn" onclick="app.startCameraStream()" class="hidden flex-1 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-sm flex items-center justify-center gap-2">
            <i data-lucide="refresh-cw" class="w-4 h-4"></i>
            <span>Retake</span>
          </button>
          <button id="submit-selfie-btn" onclick="app.uploadCapturedSelfie()" class="hidden flex-1 py-3 rounded-xl bg-gradient-to-r from-brand-600 to-emerald-500 text-white font-bold text-sm shadow-lg shadow-brand-500/20 flex items-center justify-center gap-2">
            <i data-lucide="send" class="w-4 h-4"></i>
            <span>Submit to Owner</span>
          </button>
        </div>
      </div>
    `;

    modal.classList.remove('hidden');
    lucide.createIcons();
    this.startCameraStream();
  },

  async startCameraStream() {
    const video = document.getElementById('selfie-video');
    const previewImg = document.getElementById('selfie-preview-img');
    const loading = document.getElementById('camera-loading');
    const snapBtn = document.getElementById('snap-btn');
    const retakeBtn = document.getElementById('retake-btn');
    const submitBtn = document.getElementById('submit-selfie-btn');

    if (previewImg) previewImg.classList.add('hidden');
    if (video) video.classList.remove('hidden');
    if (snapBtn) snapBtn.classList.remove('hidden');
    if (retakeBtn) retakeBtn.classList.add('hidden');
    if (submitBtn) submitBtn.classList.add('hidden');

    try {
      this.stopCamera();
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 720 }, height: { ideal: 720 } },
        audio: false
      });
      this.state.cameraStream = stream;
      if (video) {
        video.srcObject = stream;
        video.onloadedmetadata = () => {
          if (loading) loading.classList.add('hidden');
        };
      }
    } catch (err) {
      console.warn('Live camera stream not supported or denied, offering file upload fallback', err);
      if (loading) {
        loading.innerHTML = `
          <i data-lucide="alert-circle" class="w-6 h-6 text-amber-400"></i>
          <span class="text-xs text-center px-4">Camera access unavailable in this browser. Please use the "Select Photo" button to take a photo.</span>
        `;
        lucide.createIcons();
      }
    }
  },

  snapSelfie() {
    const video = document.getElementById('selfie-video');
    const canvas = document.getElementById('selfie-canvas');
    const previewImg = document.getElementById('selfie-preview-img');
    const snapBtn = document.getElementById('snap-btn');
    const retakeBtn = document.getElementById('retake-btn');
    const submitBtn = document.getElementById('submit-selfie-btn');

    if (!video || !canvas) return;

    canvas.width = video.videoWidth || 480;
    canvas.height = video.videoHeight || 480;
    const ctx = canvas.getContext('2d');

    // Flip horizontal for natural mirror selfie
    ctx.translate(canvas.width, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    canvas.toBlob((blob) => {
      this.state.capturedSelfieBlob = blob;
      previewImg.src = URL.createObjectURL(blob);
      previewImg.classList.remove('hidden');
      video.classList.add('hidden');
      snapBtn.classList.add('hidden');
      retakeBtn.classList.remove('hidden');
      submitBtn.classList.remove('hidden');
      this.stopCamera();
      lucide.createIcons();
    }, 'image/jpeg', 0.85);
  },

  stopCamera() {
    if (this.state.cameraStream) {
      this.state.cameraStream.getTracks().forEach(track => track.stop());
      this.state.cameraStream = null;
    }
  },

  async uploadCapturedSelfie() {
    if (!this.state.capturedSelfieBlob) {
      this.showToast('Please take a selfie first', 'error');
      return;
    }

    const note = document.getElementById('selfie-note-input')?.value || 'Workplace Selfie Check-in';
    const submitBtn = document.getElementById('submit-selfie-btn');
    submitBtn.disabled = true;
    submitBtn.innerHTML = `<i data-lucide="loader-2" class="w-4 h-4 animate-spin"></i> Submitting...`;
    lucide.createIcons();

    const formData = new FormData();
    formData.append('selfie', this.state.capturedSelfieBlob, 'selfie.jpg');
    formData.append('note', note);

    try {
      await this.api('/attendance/selfie', {
        method: 'POST',
        body: formData
      });

      this.showToast('Selfie uploaded! Owner Rohit has been notified for approval.', 'success');
      this.closeModal();
      this.loadEmployeeCalendarData();
    } catch (e) {
      submitBtn.disabled = false;
      submitBtn.innerHTML = `<i data-lucide="send" class="w-4 h-4"></i> Submit to Owner`;
      lucide.createIcons();
    }
  },

  async handleSelfieFileSelect(e) {
    const file = e.target.files[0];
    if (!file) return;

    this.state.capturedSelfieBlob = file;
    const note = prompt('Enter workplace note (optional):', 'Field site check-in') || 'Workplace Selfie';

    const formData = new FormData();
    formData.append('selfie', file);
    formData.append('note', note);

    try {
      this.showToast('Uploading workplace selfie...', 'info');
      await this.api('/attendance/selfie', {
        method: 'POST',
        body: formData
      });
      this.showToast('Selfie uploaded successfully! Waiting for Owner Rohit\'s approval.', 'success');
      this.loadEmployeeCalendarData();
    } catch (err) {
      console.error(err);
    }
  },

  previewImageModal(url) {
    const modal = document.getElementById('modal-container');
    const content = document.getElementById('modal-content');
    if (!modal || !content) return;

    content.innerHTML = `
      <div class="p-4 space-y-3">
        <div class="flex items-center justify-between">
          <h3 class="text-sm font-bold text-white">Workplace Selfie Photo</h3>
          <button onclick="app.closeModal()" class="text-slate-400 hover:text-white">&times;</button>
        </div>
        <div class="rounded-xl overflow-hidden bg-black max-h-[70vh] flex items-center justify-center">
          <img src="${url}" alt="Selfie" class="w-full h-auto object-contain">
        </div>
      </div>
    `;
    modal.classList.remove('hidden');
  },

  closeModal() {
    this.stopCamera();
    const modal = document.getElementById('modal-container');
    if (modal) modal.classList.add('hidden');
  },

  // ==========================================
  // VIEW: OWNER PORTAL ("Ram Laxmi Agriculture Services")
  // ==========================================
  async renderOwnerPortal(container) {
    const user = this.state.user;
    if (!user || user.role !== 'owner') {
      this.navigate('owner-login');
      return;
    }

    container.innerHTML = `
      <div class="flex-1 flex flex-col gap-6 animate-fadeIn pb-12">
        
        <!-- Owner Header Banner -->
        <div class="bg-gradient-to-r from-slate-900 to-slate-950 border border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div class="flex items-center gap-4">
            <div class="w-14 h-14 rounded-2xl bg-amber-500/20 text-amber-400 border border-amber-500/30 flex items-center justify-center flex-shrink-0 text-xl font-bold">
              👑
            </div>
            <div>
              <div class="flex items-center gap-2">
                <h2 class="text-xl sm:text-2xl font-heading font-bold text-white">Ram Laxmi Agriculture Services</h2>
                <span class="px-2.5 py-0.5 rounded-full bg-amber-950 border border-amber-700/60 text-amber-300 text-[11px] font-bold">Owner Rohit</span>
              </div>
              <p class="text-xs sm:text-sm text-slate-400 mt-0.5">
                Admin Operations & Staff Attendance Control Panel
              </p>
            </div>
          </div>

          <div class="flex items-center gap-2 w-full sm:w-auto">
            <button onclick="app.navigate('landing')" class="flex-1 sm:flex-none px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors border border-slate-700">
              <i data-lucide="arrow-left" class="w-4 h-4"></i>
              <span>Back</span>
            </button>
            <button onclick="app.refreshOwnerData()" class="px-4 py-2 rounded-xl bg-amber-900/60 hover:bg-amber-800 text-amber-300 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors border border-amber-700/50">
              <i data-lucide="refresh-cw" class="w-4 h-4"></i>
              <span>Refresh</span>
            </button>
          </div>
        </div>

        <!-- OWNER NAVIGATION TABS -->
        <div class="flex items-center gap-2 overflow-x-auto pb-2 border-b border-slate-800">
          <button onclick="app.switchOwnerTab('dashboard')" class="owner-tab-btn px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all whitespace-nowrap ${this.state.ownerTab === 'dashboard' ? 'bg-amber-500 text-slate-950 shadow-lg shadow-amber-500/20' : 'bg-slate-900 text-slate-300 hover:bg-slate-800 border border-slate-800'}">
            <i data-lucide="layout-dashboard" class="w-4 h-4"></i>
            <span>Dashboard</span>
          </button>

          <button onclick="app.switchOwnerTab('staff')" class="owner-tab-btn px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all whitespace-nowrap ${this.state.ownerTab === 'staff' ? 'bg-amber-500 text-slate-950 shadow-lg shadow-amber-500/20' : 'bg-slate-900 text-slate-300 hover:bg-slate-800 border border-slate-800'}">
            <i data-lucide="users" class="w-4 h-4"></i>
            <span>Module 1: Staff & Workers</span>
          </button>

          <button onclick="app.switchOwnerTab('attendance')" class="owner-tab-btn px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all whitespace-nowrap ${this.state.ownerTab === 'attendance' ? 'bg-amber-500 text-slate-950 shadow-lg shadow-amber-500/20' : 'bg-slate-900 text-slate-300 hover:bg-slate-800 border border-slate-800'}">
            <i data-lucide="calendar-check" class="w-4 h-4"></i>
            <span>Daily Attendance Marker</span>
          </button>

          <button onclick="app.switchOwnerTab('advances')" class="owner-tab-btn px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all whitespace-nowrap ${this.state.ownerTab === 'advances' ? 'bg-amber-500 text-slate-950 shadow-lg shadow-amber-500/20' : 'bg-slate-900 text-slate-300 hover:bg-slate-800 border border-slate-800'}">
            <i data-lucide="banknote" class="w-4 h-4"></i>
            <span>Advance Payments (उचल)</span>
          </button>

          <button onclick="app.switchOwnerTab('clients')" class="owner-tab-btn px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all whitespace-nowrap ${this.state.ownerTab === 'clients' ? 'bg-amber-500 text-slate-950 shadow-lg shadow-amber-500/20' : 'bg-slate-900 text-slate-300 hover:bg-slate-800 border border-slate-800'}">
            <i data-lucide="tractor" class="w-4 h-4"></i>
            <span>Module 2: Clients</span>
          </button>

          <button onclick="app.switchOwnerTab('company')" class="owner-tab-btn px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all whitespace-nowrap ${this.state.ownerTab === 'company' ? 'bg-amber-500 text-slate-950 shadow-lg shadow-amber-500/20' : 'bg-slate-900 text-slate-300 hover:bg-slate-800 border border-slate-800'}">
            <i data-lucide="building" class="w-4 h-4"></i>
            <span>Company Info</span>
          </button>
        </div>

        <!-- OWNER ACTIVE TAB CONTENT -->
        <div id="owner-tab-container">
          <!-- Injected dynamically based on tab -->
        </div>

      </div>
    `;

    this.renderActiveOwnerTab();
  },

  switchOwnerTab(tab) {
    this.state.ownerTab = tab;
    this.renderOwnerPortal(document.getElementById('app-container'));
  },

  refreshOwnerData() {
    this.renderActiveOwnerTab();
    this.showToast('Data refreshed', 'info');
  },

  renderActiveOwnerTab() {
    const container = document.getElementById('owner-tab-container');
    if (!container) return;

    switch (this.state.ownerTab) {
      case 'dashboard':
        this.renderOwnerDashboard(container);
        break;
      case 'staff':
        this.renderOwnerStaffTab(container);
        break;
      case 'attendance':
        this.renderOwnerAttendanceMarkerTab(container);
        break;
      case 'advances':
        this.renderOwnerAdvancesTab(container);
        break;
      case 'clients':
        this.renderOwnerClientsTab(container);
        break;
      case 'company':
        this.renderOwnerCompanyTab(container);
        break;
      default:
        this.renderOwnerDashboard(container);
    }
  },

  // ==========================================
  // TAB 1: OWNER DASHBOARD (Small Dashboard + Selfie Approvals)
  // ==========================================
  async renderOwnerDashboard(container) {
    container.innerHTML = `
      <div class="flex items-center justify-center py-12">
        <i data-lucide="loader-2" class="w-8 h-8 animate-spin text-amber-500"></i>
      </div>
    `;
    lucide.createIcons();

    try {
      const data = await this.api('/owner/dashboard');
      const { stats, pendingSelfies, employeesToday, today } = data;

      container.innerHTML = `
        <div class="space-y-6">
          
          <!-- KPI Stats Overview Cards -->
          <div class="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
            
            <div class="bg-gradient-to-br from-emerald-950/80 to-slate-900 border-2 border-emerald-500/50 rounded-2xl p-4 shadow-xl">
              <div class="flex items-center justify-between text-emerald-400 mb-1">
                <span class="text-xs font-semibold uppercase">On Site Today</span>
                <i data-lucide="user-check" class="w-5 h-5"></i>
              </div>
              <h3 class="text-2xl sm:text-3xl font-extrabold text-white">${stats.onSiteToday} <span class="text-xs font-normal text-slate-400">/ ${stats.totalEmployees}</span></h3>
              <p class="text-[11px] text-emerald-400 mt-1 font-medium">Workers Present on Site</p>
            </div>

            <div class="bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-lg">
              <div class="flex items-center justify-between text-slate-400 mb-1">
                <span class="text-xs font-semibold uppercase">Total Workers</span>
                <i data-lucide="users" class="w-5 h-5 text-slate-400"></i>
              </div>
              <h3 class="text-2xl sm:text-3xl font-extrabold text-white">${stats.totalEmployees}</h3>
              <p class="text-[11px] text-slate-400 mt-1">Active staff members</p>
            </div>

            <div class="bg-gradient-to-br from-blue-950/80 to-slate-900 border ${pendingSelfies.length > 0 ? 'border-blue-500 animate-pulse' : 'border-slate-800'} rounded-2xl p-4 shadow-xl">
              <div class="flex items-center justify-between text-blue-400 mb-1">
                <span class="text-xs font-semibold uppercase">Pending Selfies</span>
                <i data-lucide="camera" class="w-5 h-5"></i>
              </div>
              <h3 class="text-2xl sm:text-3xl font-extrabold text-white">${stats.pendingSelfiesCount}</h3>
              <p class="text-[11px] text-blue-400 mt-1 font-medium">${pendingSelfies.length > 0 ? 'Action Needed' : 'All Clear'}</p>
            </div>

            <div class="bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-lg">
              <div class="flex items-center justify-between text-amber-400 mb-1">
                <span class="text-xs font-semibold uppercase">Advances Month</span>
                <i data-lucide="banknote" class="w-5 h-5"></i>
              </div>
              <h3 class="text-2xl sm:text-3xl font-extrabold text-amber-400">₹${stats.monthlyAdvances}</h3>
              <p class="text-[11px] text-slate-400 mt-1">Auto-deducted from pay</p>
            </div>

            <div class="bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-lg">
              <div class="flex items-center justify-between text-sky-400 mb-1">
                <span class="text-xs font-semibold uppercase">Active Clients</span>
                <i data-lucide="tractor" class="w-5 h-5"></i>
              </div>
              <h3 class="text-2xl sm:text-3xl font-extrabold text-white">${stats.activeClients}</h3>
              <p class="text-[11px] text-slate-400 mt-1">Ongoing Farm Projects</p>
            </div>

          </div>

          <!-- 📸 LIVE SELFIE ATTENDANCE APPROVAL QUEUE -->
          <div class="bg-slate-900 border border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xl space-y-4">
            <div class="flex items-center justify-between">
              <div>
                <h3 class="text-lg font-heading font-bold text-white flex items-center gap-2">
                  <i data-lucide="camera" class="w-5 h-5 text-blue-400"></i>
                  <span>Live Workplace Selfie Approvals</span>
                  ${pendingSelfies.length > 0 ? `<span class="px-2 py-0.5 rounded-full bg-blue-600 text-white text-xs font-bold">${pendingSelfies.length} Pending</span>` : ''}
                </h3>
                <p class="text-xs text-slate-400">Review incoming workplace selfies sent by employees and mark attendance</p>
              </div>
            </div>

            ${pendingSelfies.length === 0 ? `
              <div class="text-center py-8 bg-slate-950/60 rounded-2xl border border-slate-800/80 text-slate-400">
                <i data-lucide="check-check" class="w-8 h-8 mx-auto text-emerald-400 mb-2"></i>
                <p class="text-sm font-semibold text-white">No Pending Selfie Approvals</p>
                <p class="text-xs text-slate-500 mt-1">When employees upload workplace selfies from the Kamgar app, they appear here instantly.</p>
              </div>
            ` : `
              <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                ${pendingSelfies.map(s => `
                  <div class="bg-slate-950 border-2 border-blue-500/40 rounded-2xl p-4 flex flex-col justify-between gap-3 shadow-lg">
                    <div class="flex items-start gap-3">
                      <div onclick="app.previewImageModal('${s.selfie_url}')" class="w-16 h-16 rounded-xl overflow-hidden bg-black cursor-pointer border border-blue-500/50 flex-shrink-0 relative group">
                        <img src="${s.selfie_url}" alt="Selfie" class="w-full h-full object-cover">
                        <div class="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white transition-opacity">
                          <i data-lucide="zoom-in" class="w-4 h-4"></i>
                        </div>
                      </div>
                      <div class="flex-1 min-w-0">
                        <h4 class="text-sm font-bold text-white truncate">${s.employee_name}</h4>
                        <p class="text-[11px] text-slate-400">${s.designation} • ${s.employee_phone}</p>
                        <p class="text-[10px] text-blue-400 font-semibold mt-0.5">Time: ${s.check_in_time || 'Today'}</p>
                        <p class="text-[11px] text-slate-300 italic truncate mt-1">"${s.note || 'Workplace Selfie'}"</p>
                      </div>
                    </div>

                    <div class="grid grid-cols-3 gap-1.5 pt-2 border-t border-slate-800">
                      <button onclick="app.approveSelfie(${s.id}, 'present')" class="py-1.5 px-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[11px] flex items-center justify-center gap-1 transition-colors">
                        <i data-lucide="check" class="w-3.5 h-3.5"></i>
                        <span>Present</span>
                      </button>
                      <button onclick="app.approveSelfie(${s.id}, 'half_day')" class="py-1.5 px-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-bold text-[11px] flex items-center justify-center gap-1 transition-colors">
                        <span>½ Day</span>
                      </button>
                      <button onclick="app.approveSelfie(${s.id}, 'rejected')" class="py-1.5 px-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-bold text-[11px] flex items-center justify-center gap-1 transition-colors">
                        <i data-lucide="x" class="w-3.5 h-3.5"></i>
                        <span>Reject</span>
                      </button>
                    </div>
                  </div>
                `).join('')}
              </div>
            `}
          </div>

          <!-- TODAY'S WORKERS ATTENDANCE QUICK TABLE -->
          <div class="bg-slate-900 border border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xl space-y-4">
            <div class="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
              <div>
                <h3 class="text-lg font-heading font-bold text-white flex items-center gap-2">
                  <i data-lucide="clipboard-check" class="w-5 h-5 text-emerald-400"></i>
                  <span>Today's On-Site Staff Status (${today})</span>
                </h3>
                <p class="text-xs text-slate-400">Quick attendance status of all active workers for today</p>
              </div>

              <button onclick="app.switchOwnerTab('attendance')" class="text-xs font-semibold text-amber-400 hover:text-amber-300 flex items-center gap-1">
                <span>Open Full Daily Marker</span>
                <i data-lucide="arrow-right" class="w-3.5 h-3.5"></i>
              </button>
            </div>

            <div class="overflow-x-auto">
              <table class="w-full text-left text-xs">
                <thead>
                  <tr class="border-b border-slate-800 text-slate-400 font-bold uppercase text-[10px]">
                    <th class="py-2.5 px-3">Worker Name</th>
                    <th class="py-2.5 px-3">Designation</th>
                    <th class="py-2.5 px-3">Pay Rate</th>
                    <th class="py-2.5 px-3">Today's Status</th>
                    <th class="py-2.5 px-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-800/60">
                  ${employeesToday.map(e => `
                    <tr class="hover:bg-slate-950/40">
                      <td class="py-3 px-3">
                        <div class="font-bold text-white">${e.name}</div>
                        <div class="text-[11px] text-slate-400">${e.phone}</div>
                      </td>
                      <td class="py-3 px-3 text-slate-300">${e.designation}</td>
                      <td class="py-3 px-3 text-emerald-400 font-semibold">₹${e.rate} <span class="text-[10px] text-slate-400">/${e.pay_type}</span></td>
                      <td class="py-3 px-3">
                        ${this.renderStatusBadge(e.today_status)}
                        ${e.selfie_url ? `<button onclick="app.previewImageModal('${e.selfie_url}')" class="ml-2 text-[11px] text-sky-400 hover:underline">Selfie</button>` : ''}
                      </td>
                      <td class="py-3 px-3 text-right">
                        <button onclick="app.openWorkerCalendarModal(${e.id})" class="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-[11px] border border-slate-700">
                          View Calendar
                        </button>
                      </td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          </div>

        </div>
      `;
      lucide.createIcons();
    } catch (e) {
      console.error(e);
    }
  },

  async approveSelfie(attendanceId, action) {
    try {
      await this.api('/attendance/approve-selfie', {
        method: 'POST',
        body: JSON.stringify({ attendance_id: attendanceId, action })
      });
      this.showToast(`Selfie marked as ${action.toUpperCase()}`, 'success');
      this.renderOwnerDashboard(document.getElementById('owner-tab-container'));
    } catch (err) {
      console.error(err);
    }
  },

  renderStatusBadge(status) {
    switch (status) {
      case 'present':
        return `<span class="px-2.5 py-0.5 rounded-full bg-emerald-950 border border-emerald-700 text-emerald-400 font-bold text-[10px]">🟢 Present</span>`;
      case 'half_day':
        return `<span class="px-2.5 py-0.5 rounded-full bg-amber-950 border border-amber-700 text-amber-400 font-bold text-[10px]">🟡 Half Day</span>`;
      case 'absent':
        return `<span class="px-2.5 py-0.5 rounded-full bg-rose-950 border border-rose-700 text-rose-400 font-bold text-[10px]">🔴 Absent</span>`;
      case 'pending_approval':
        return `<span class="px-2.5 py-0.5 rounded-full bg-blue-950 border border-blue-700 text-blue-400 font-bold text-[10px]">🟦 Selfie Pending</span>`;
      default:
        return `<span class="px-2.5 py-0.5 rounded-full bg-slate-800 border border-slate-700 text-slate-400 font-bold text-[10px]">⚪ Unmarked</span>`;
    }
  },

  // ==========================================
  // TAB 2: STAFF & ATTENDANCE MANAGEMENT (Module 1)
  // ==========================================
  async renderOwnerStaffTab(container) {
    container.innerHTML = `
      <div class="flex items-center justify-center py-12">
        <i data-lucide="loader-2" class="w-8 h-8 animate-spin text-amber-500"></i>
      </div>
    `;
    lucide.createIcons();

    try {
      const data = await this.api('/employees');
      const employees = data.employees || [];

      container.innerHTML = `
        <div class="space-y-6">
          
          <!-- Header Bar -->
          <div class="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-slate-900 border border-slate-800 rounded-3xl p-5 shadow-xl">
            <div>
              <h3 class="text-xl font-heading font-bold text-white flex items-center gap-2">
                <i data-lucide="users" class="w-5 h-5 text-amber-400"></i>
                <span>Module 1: Staff & Worker Management</span>
              </h3>
              <p class="text-xs text-slate-400">Add employees, assign Kamgar login credentials, track advances, and view attendance calendars</p>
            </div>

            <button onclick="app.openAddEmployeeModal()" class="w-full sm:w-auto py-2.5 px-5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 text-slate-950 font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-lg shadow-amber-500/20 transition-all">
              <i data-lucide="user-plus" class="w-4 h-4"></i>
              <span>Add New Employee</span>
            </button>
          </div>

          <!-- Employee Cards Grid -->
          <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            ${employees.length === 0 ? `
              <div class="col-span-full text-center py-12 bg-slate-950/60 rounded-3xl border border-slate-800 text-slate-400">
                <i data-lucide="users" class="w-10 h-10 mx-auto text-slate-600 mb-2"></i>
                <p class="font-bold text-white">No Employees Registered Yet</p>
                <p class="text-xs text-slate-500 mt-1">Click the "Add New Employee" button above to add workers with phone IDs and passwords.</p>
              </div>
            ` : employees.map(emp => `
              <div class="bg-slate-900 border border-slate-800 hover:border-slate-700 rounded-3xl p-5 shadow-xl flex flex-col justify-between gap-4 transition-all">
                
                <div>
                  <div class="flex items-start justify-between gap-2">
                    <div class="flex items-center gap-3">
                      <div class="w-12 h-12 rounded-2xl bg-amber-500/10 text-amber-400 border border-amber-500/20 flex items-center justify-center font-bold text-lg">
                        ${emp.name.charAt(0)}
                      </div>
                      <div>
                        <h4 class="text-base font-heading font-bold text-white leading-tight">${emp.name}</h4>
                        <p class="text-xs text-slate-400">${emp.designation}</p>
                      </div>
                    </div>

                    ${this.renderStatusBadge(emp.today_status)}
                  </div>

                  <div class="mt-4 p-3 rounded-2xl bg-slate-950 border border-slate-800/80 space-y-1.5 text-xs">
                    <div class="flex items-center justify-between text-slate-300">
                      <span class="text-slate-500">Kamgar Login ID:</span>
                      <span class="font-mono font-semibold text-amber-300">${emp.username}</span>
                    </div>
                    <div class="flex items-center justify-between text-slate-300">
                      <span class="text-slate-500">Phone:</span>
                      <span>${emp.phone}</span>
                    </div>
                    <div class="flex items-center justify-between text-slate-300">
                      <span class="text-slate-500">Salary Rate:</span>
                      <span class="text-emerald-400 font-bold">₹${emp.rate} / ${emp.pay_type}</span>
                    </div>
                    <div class="flex items-center justify-between text-slate-300">
                      <span class="text-slate-500">Month Advance Taken:</span>
                      <span class="text-rose-400 font-bold">₹${emp.total_advance_month}</span>
                    </div>
                  </div>
                </div>

                <!-- Action Buttons -->
                <div class="flex flex-col gap-2 pt-2 border-t border-slate-800">
                  <button onclick="app.openWorkerCalendarModal(${emp.id})" class="w-full py-2 px-3 rounded-xl bg-gradient-to-r from-emerald-600 to-brand-600 hover:from-emerald-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-md">
                    <i data-lucide="calendar" class="w-3.5 h-3.5"></i>
                    <span>Monthly Attendance Calendar (Green/Red)</span>
                  </button>

                  <div class="grid grid-cols-3 gap-2">
                    <button onclick="app.openGiveAdvanceModal(${emp.id}, '${emp.name}')" class="py-1.5 px-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-400 font-semibold text-[11px] border border-slate-700 flex items-center justify-center gap-1">
                      <i data-lucide="banknote" class="w-3 h-3"></i>
                      <span>Advance</span>
                    </button>
                    <button onclick="app.openEditEmployeeModal(${JSON.stringify(emp).replace(/"/g, '&quot;')})" class="py-1.5 px-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold text-[11px] border border-slate-700 flex items-center justify-center gap-1">
                      <i data-lucide="edit" class="w-3 h-3"></i>
                      <span>Edit</span>
                    </button>
                    <button onclick="app.deleteEmployee(${emp.id}, '${emp.name}')" class="py-1.5 px-2 rounded-xl bg-rose-950/60 hover:bg-rose-900 text-rose-300 font-semibold text-[11px] border border-rose-800/60 flex items-center justify-center gap-1">
                      <i data-lucide="trash-2" class="w-3 h-3"></i>
                      <span>Delete</span>
                    </button>
                  </div>
                </div>

              </div>
            `).join('')}
          </div>

        </div>
      `;
      lucide.createIcons();
    } catch (e) {
      console.error(e);
    }
  },

  // MODAL: Add New Employee
  openAddEmployeeModal() {
    const modal = document.getElementById('modal-container');
    const content = document.getElementById('modal-content');
    if (!modal || !content) return;

    content.innerHTML = `
      <div class="p-6 space-y-4">
        <div class="flex items-center justify-between border-b border-slate-800 pb-3">
          <h3 class="text-base font-heading font-bold text-white flex items-center gap-2">
            <i data-lucide="user-plus" class="w-5 h-5 text-amber-400"></i>
            <span>Add New Employee (Kamgar)</span>
          </h3>
          <button onclick="app.closeModal()" class="text-slate-400 hover:text-white">&times;</button>
        </div>

        <form onsubmit="app.handleAddEmployee(event)" class="space-y-3 text-xs">
          <div>
            <label class="block font-semibold text-slate-300 mb-1">Worker Full Name *</label>
            <input type="text" id="add-emp-name" placeholder="e.g. Suresh Patil" required
              class="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-white text-xs focus:outline-none focus:border-amber-500">
          </div>

          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="block font-semibold text-slate-300 mb-1">Phone Number (Login ID) *</label>
              <input type="text" id="add-emp-phone" placeholder="e.g. 9876543210" required
                class="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-white text-xs focus:outline-none focus:border-amber-500">
            </div>
            <div>
              <label class="block font-semibold text-slate-300 mb-1">Set Login Password *</label>
              <input type="text" id="add-emp-password" placeholder="e.g. 1234 or pass123" required
                class="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-white text-xs focus:outline-none focus:border-amber-500">
            </div>
          </div>

          <div>
            <label class="block font-semibold text-slate-300 mb-1">Designation / Role</label>
            <input type="text" id="add-emp-designation" placeholder="e.g. Tractor Driver, Harvester, Field Supervisor" value="Field Worker"
              class="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-white text-xs focus:outline-none focus:border-amber-500">
          </div>

          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="block font-semibold text-slate-300 mb-1">Salary Payment Type</label>
              <select id="add-emp-paytype" class="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-white text-xs focus:outline-none focus:border-amber-500">
                <option value="daily">Daily Wage (दैनिक)</option>
                <option value="weekly" selected>Weekly (साप्ताहिक)</option>
                <option value="monthly">Monthly (मासिक)</option>
              </select>
            </div>
            <div>
              <label class="block font-semibold text-slate-300 mb-1">Wage Rate (₹) *</label>
              <input type="number" id="add-emp-rate" placeholder="500" value="500" required
                class="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-white text-xs focus:outline-none focus:border-amber-500">
            </div>
          </div>

          <div>
            <label class="block font-semibold text-slate-300 mb-1">Joining Date</label>
            <input type="date" id="add-emp-date" value="${new Date().toISOString().split('T')[0]}"
              class="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-white text-xs focus:outline-none focus:border-amber-500">
          </div>

          <div class="pt-3">
            <button type="submit" class="w-full py-3 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 text-slate-950 font-bold text-xs shadow-lg shadow-amber-500/20">
              Save & Register Employee
            </button>
          </div>
        </form>
      </div>
    `;

    modal.classList.remove('hidden');
    lucide.createIcons();
  },

  async handleAddEmployee(e) {
    e.preventDefault();
    const name = document.getElementById('add-emp-name').value;
    const phone = document.getElementById('add-emp-phone').value;
    const password = document.getElementById('add-emp-password').value;
    const designation = document.getElementById('add-emp-designation').value;
    const pay_type = document.getElementById('add-emp-paytype').value;
    const rate = document.getElementById('add-emp-rate').value;
    const joining_date = document.getElementById('add-emp-date').value;

    try {
      await this.api('/employees', {
        method: 'POST',
        body: JSON.stringify({
          username: phone,
          password,
          name,
          phone,
          designation,
          pay_type,
          rate,
          joining_date
        })
      });

      this.showToast(`Employee ${name} added successfully!`, 'success');
      this.closeModal();
      this.renderOwnerStaffTab(document.getElementById('owner-tab-container'));
    } catch (err) {
      console.error(err);
    }
  },

  // MODAL: Edit Employee
  openEditEmployeeModal(emp) {
    const modal = document.getElementById('modal-container');
    const content = document.getElementById('modal-content');
    if (!modal || !content) return;

    content.innerHTML = `
      <div class="p-6 space-y-4">
        <div class="flex items-center justify-between border-b border-slate-800 pb-3">
          <h3 class="text-base font-heading font-bold text-white flex items-center gap-2">
            <i data-lucide="edit" class="w-5 h-5 text-amber-400"></i>
            <span>Edit Employee Details</span>
          </h3>
          <button onclick="app.closeModal()" class="text-slate-400 hover:text-white">&times;</button>
        </div>

        <form onsubmit="app.handleUpdateEmployee(event, ${emp.id})" class="space-y-3 text-xs">
          <div>
            <label class="block font-semibold text-slate-300 mb-1">Full Name</label>
            <input type="text" id="edit-emp-name" value="${emp.name}" required
              class="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-white text-xs focus:outline-none focus:border-amber-500">
          </div>

          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="block font-semibold text-slate-300 mb-1">Phone / Login ID</label>
              <input type="text" id="edit-emp-username" value="${emp.username}" required
                class="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-white text-xs focus:outline-none focus:border-amber-500">
            </div>
            <div>
              <label class="block font-semibold text-slate-300 mb-1">New Password (Optional)</label>
              <input type="text" id="edit-emp-password" placeholder="Leave empty to keep unchanged"
                class="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-white text-xs focus:outline-none focus:border-amber-500">
            </div>
          </div>

          <div>
            <label class="block font-semibold text-slate-300 mb-1">Designation</label>
            <input type="text" id="edit-emp-designation" value="${emp.designation}"
              class="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-white text-xs focus:outline-none focus:border-amber-500">
          </div>

          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="block font-semibold text-slate-300 mb-1">Payment Type</label>
              <select id="edit-emp-paytype" class="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-white text-xs">
                <option value="daily" ${emp.pay_type === 'daily' ? 'selected' : ''}>Daily Wage</option>
                <option value="weekly" ${emp.pay_type === 'weekly' ? 'selected' : ''}>Weekly</option>
                <option value="monthly" ${emp.pay_type === 'monthly' ? 'selected' : ''}>Monthly</option>
              </select>
            </div>
            <div>
              <label class="block font-semibold text-slate-300 mb-1">Wage Rate (₹)</label>
              <input type="number" id="edit-emp-rate" value="${emp.rate}" required
                class="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-white text-xs focus:outline-none focus:border-amber-500">
            </div>
          </div>

          <div>
            <label class="block font-semibold text-slate-300 mb-1">Account Status</label>
            <select id="edit-emp-status" class="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-white text-xs">
              <option value="active" ${emp.status === 'active' ? 'selected' : ''}>Active (सक्रिय)</option>
              <option value="inactive" ${emp.status === 'inactive' ? 'selected' : ''}>Inactive (निष्क्रिय)</option>
            </select>
          </div>

          <div class="pt-3">
            <button type="submit" class="w-full py-3 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 text-slate-950 font-bold text-xs">
              Save Changes
            </button>
          </div>
        </form>
      </div>
    `;

    modal.classList.remove('hidden');
    lucide.createIcons();
  },

  async handleUpdateEmployee(e, id) {
    e.preventDefault();
    const name = document.getElementById('edit-emp-name').value;
    const username = document.getElementById('edit-emp-username').value;
    const password = document.getElementById('edit-emp-password').value;
    const designation = document.getElementById('edit-emp-designation').value;
    const pay_type = document.getElementById('edit-emp-paytype').value;
    const rate = document.getElementById('edit-emp-rate').value;
    const status = document.getElementById('edit-emp-status').value;

    try {
      await this.api(`/employees/${id}`, {
        method: 'PUT',
        body: JSON.stringify({
          name,
          username,
          phone: username,
          password: password || undefined,
          designation,
          pay_type,
          rate,
          status
        })
      });

      this.showToast('Employee updated successfully', 'success');
      this.closeModal();
      this.renderOwnerStaffTab(document.getElementById('owner-tab-container'));
    } catch (err) {
      console.error(err);
    }
  },

  async deleteEmployee(id, name) {
    if (!confirm(`Are you sure you want to remove employee "${name}"? This will delete their attendance and advance history.`)) {
      return;
    }

    try {
      await this.api(`/employees/${id}`, { method: 'DELETE' });
      this.showToast(`Employee ${name} removed`, 'success');
      this.renderOwnerStaffTab(document.getElementById('owner-tab-container'));
    } catch (err) {
      console.error(err);
    }
  },

  // ==========================================
  // MODAL: MONTHLY ATTENDANCE CALENDAR (GREEN/RED BOXES)
  // ==========================================
  async openWorkerCalendarModal(employeeId) {
    this.state.activeWorkerModalId = employeeId;
    const modal = document.getElementById('modal-container');
    const content = document.getElementById('modal-content');
    if (!modal || !content) return;

    modal.classList.remove('hidden');
    content.className = "bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-2xl overflow-hidden shadow-2xl animate-scaleIn max-h-[90vh] flex flex-col";
    
    content.innerHTML = `
      <div class="p-5 flex items-center justify-between border-b border-slate-800">
        <h3 class="text-base font-heading font-bold text-white flex items-center gap-2">
          <i data-lucide="calendar" class="w-5 h-5 text-emerald-400"></i>
          <span>Worker Monthly Attendance & Salary Statement</span>
        </h3>
        <button onclick="app.closeModal()" class="text-slate-400 hover:text-white p-1">&times;</button>
      </div>

      <div id="modal-cal-body" class="p-5 overflow-y-auto space-y-5 flex-1">
        <div class="flex items-center justify-center py-10">
          <i data-lucide="loader-2" class="w-6 h-6 animate-spin text-emerald-400"></i>
        </div>
      </div>
    `;
    lucide.createIcons();

    await this.fetchAndRenderModalCalendar(employeeId);
  },

  async fetchAndRenderModalCalendar(employeeId) {
    const body = document.getElementById('modal-cal-body');
    if (!body) return;

    try {
      const data = await this.api(`/employees/${employeeId}/calendar?month=${this.state.selectedMonth}`);
      const { employee, stats, salary, attendance, advances } = data;

      body.innerHTML = `
        <!-- Worker Header Card -->
        <div class="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-slate-950 p-4 rounded-2xl border border-slate-800">
          <div>
            <h4 class="text-lg font-bold text-white">${employee.name}</h4>
            <p class="text-xs text-slate-400">${employee.designation} • Phone: ${employee.phone}</p>
          </div>

          <div class="flex items-center gap-2">
            <span class="text-xs text-slate-400 font-semibold">Month:</span>
            <input type="month" value="${this.state.selectedMonth}" onchange="app.changeModalCalMonth(${employeeId}, this.value)"
              class="px-3 py-1.5 bg-slate-900 border border-slate-700 rounded-xl text-white text-xs font-semibold">
          </div>
        </div>

        <!-- Wage & Deduction Calculation Box -->
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
          <div class="p-3 rounded-xl bg-slate-950 border border-slate-800">
            <span class="text-slate-400">Days Worked:</span>
            <p class="text-base font-bold text-white mt-0.5">${stats.effectiveWorkedDays} Days</p>
            <span class="text-[10px] text-emerald-400">${stats.presentDays} Full, ${stats.halfDays} Half</span>
          </div>

          <div class="p-3 rounded-xl bg-slate-950 border border-slate-800">
            <span class="text-slate-400">Gross Wages:</span>
            <p class="text-base font-bold text-white mt-0.5">₹${salary.grossSalary}</p>
            <span class="text-[10px] text-slate-500">Rate: ₹${salary.rate}/${salary.payType}</span>
          </div>

          <div class="p-3 rounded-xl bg-slate-950 border border-slate-800">
            <span class="text-slate-400">Advance Deducted:</span>
            <p class="text-base font-bold text-rose-400 mt-0.5">₹${salary.totalAdvance}</p>
            <span class="text-[10px] text-slate-500">Total Advance</span>
          </div>

          <div class="p-3 rounded-xl bg-emerald-950/60 border border-emerald-700">
            <span class="text-emerald-300 font-semibold">Net Payable:</span>
            <p class="text-base font-extrabold text-emerald-400 mt-0.5">₹${salary.netPayable}</p>
            <span class="text-[10px] text-emerald-300">Take-home</span>
          </div>
        </div>

        <!-- Quick Share & Print Actions -->
        <div class="flex items-center gap-2 flex-wrap">
          <button onclick="app.shareSalaryOnWhatsApp('${employee.name}', '${employee.phone}', '${this.state.selectedMonth}', ${stats.effectiveWorkedDays}, ${salary.rate}, ${salary.grossSalary}, ${salary.totalAdvance}, ${salary.netPayable})" class="flex-1 py-2 px-3 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-md">
            <span>📱 Share Pay Slip on WhatsApp</span>
          </button>
          <button onclick="app.printSalaryVoucher('${employee.name}', '${employee.phone}', '${employee.designation}', '${this.state.selectedMonth}', ${stats.effectiveWorkedDays}, ${salary.rate}, ${salary.grossSalary}, ${salary.totalAdvance}, ${salary.netPayable})" class="py-2 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs border border-slate-700 flex items-center justify-center gap-1.5">
            <i data-lucide="printer" class="w-3.5 h-3.5"></i>
            <span>Print / PDF Voucher</span>
          </button>
        </div>

        <!-- Color-Coded Calendar Grid -->
        <div class="space-y-3">
          <div class="flex items-center justify-between">
            <h5 class="text-xs font-bold uppercase tracking-wider text-slate-400">Monthly Attendance Grid</h5>
            <!-- Mini Legend -->
            <div class="flex items-center gap-3 text-[11px] text-slate-400">
              <span class="flex items-center gap-1"><span class="w-2.5 h-2.5 rounded-full bg-emerald-500"></span> Present</span>
              <span class="flex items-center gap-1"><span class="w-2.5 h-2.5 rounded-full bg-rose-500"></span> Absent</span>
              <span class="flex items-center gap-1"><span class="w-2.5 h-2.5 rounded-full bg-amber-500"></span> Half Day</span>
            </div>
          </div>

          <div class="grid grid-cols-7 gap-1.5 sm:gap-2 bg-slate-950 p-4 rounded-2xl border border-slate-800">
            ${this.buildCalendarHtml(this.state.selectedMonth, attendance)}
          </div>
        </div>

        <!-- Advances List in this Month -->
        <div class="space-y-2 pt-2 border-t border-slate-800">
          <div class="flex items-center justify-between">
            <h5 class="text-xs font-bold text-white flex items-center gap-1.5">
              <i data-lucide="receipt" class="w-3.5 h-3.5 text-amber-400"></i>
              <span>Advance Deductions in ${this.state.selectedMonth}</span>
            </h5>
            <button onclick="app.openGiveAdvanceModal(${employeeId}, '${employee.name}')" class="px-2.5 py-1 rounded-lg bg-amber-500/20 text-amber-300 hover:bg-amber-500/30 text-[11px] font-bold border border-amber-500/40">
              + Issue Advance
            </button>
          </div>

          ${advances.length === 0 ? `
            <p class="text-xs text-slate-500 italic">No advance deductions recorded for this month.</p>
          ` : `
            <div class="space-y-1.5">
              ${advances.map(adv => `
                <div class="flex items-center justify-between p-2.5 rounded-xl bg-slate-950 border border-slate-800/80 text-xs">
                  <div>
                    <span class="font-bold text-white">₹${adv.amount}</span>
                    <span class="text-slate-400 text-[11px]"> (${adv.payment_mode}) • ${adv.date}</span>
                    <p class="text-[10px] text-slate-500">${adv.notes || 'Advance payment'}</p>
                  </div>
                  <button onclick="app.deleteAdvance(${adv.id})" class="text-rose-400 hover:text-rose-300 text-[11px] font-medium p-1">
                    Delete
                  </button>
                </div>
              `).join('')}
            </div>
          `}
        </div>
      `;
      lucide.createIcons();
    } catch (e) {
      console.error(e);
    }
  },

  changeModalCalMonth(empId, month) {
    this.state.selectedMonth = month;
    this.fetchAndRenderModalCalendar(empId);
  },

  // ==========================================
  // TAB 3: DAILY ATTENDANCE MARKER (MANUAL BY OWNER)
  // ==========================================
  async renderOwnerAttendanceMarkerTab(container) {
    container.innerHTML = `
      <div class="flex items-center justify-center py-12">
        <i data-lucide="loader-2" class="w-8 h-8 animate-spin text-amber-500"></i>
      </div>
    `;
    lucide.createIcons();

    try {
      const data = await this.api(`/attendance/daily?date=${this.state.selectedDate}`);
      const list = data.attendance || [];

      container.innerHTML = `
        <div class="space-y-6">
          
          <!-- Marker Header -->
          <div class="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-slate-900 border border-slate-800 rounded-3xl p-5 shadow-xl">
            <div>
              <h3 class="text-xl font-heading font-bold text-white flex items-center gap-2">
                <i data-lucide="calendar-check" class="w-5 h-5 text-emerald-400"></i>
                <span>Manual Attendance Marker</span>
              </h3>
              <p class="text-xs text-slate-400">Owner has full rights to manually mark attendance for workers without smartphones</p>
            </div>

            <!-- Date Picker & Quick Actions -->
            <div class="flex items-center gap-2 flex-wrap">
              <input type="date" value="${this.state.selectedDate}" onchange="app.changeAttendanceDate(this.value)"
                class="px-3.5 py-2 bg-slate-950 border border-slate-800 rounded-xl text-white text-xs font-semibold focus:outline-none focus:border-amber-500">
              
              <button onclick="app.markAllRows('present')" class="px-3 py-2 rounded-xl bg-emerald-950 border border-emerald-700 text-emerald-300 hover:bg-emerald-900 text-xs font-bold flex items-center gap-1">
                <i data-lucide="check-check" class="w-3.5 h-3.5"></i>
                <span>Mark All Present</span>
              </button>
              
              <button onclick="app.markAllRows('absent')" class="px-3 py-2 rounded-xl bg-rose-950 border border-rose-700 text-rose-300 hover:bg-rose-900 text-xs font-bold flex items-center gap-1">
                <i data-lucide="x" class="w-3.5 h-3.5"></i>
                <span>Mark All Absent</span>
              </button>
            </div>
          </div>

          <!-- Attendance Table Form -->
          <div class="bg-slate-900 border border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xl space-y-4">
            <form onsubmit="app.handleSaveManualAttendance(event)" class="space-y-4">
              <div class="overflow-x-auto">
                <table class="w-full text-left text-xs">
                  <thead>
                    <tr class="border-b border-slate-800 text-slate-400 font-bold uppercase text-[10px]">
                      <th class="py-2.5 px-3">Worker Name</th>
                      <th class="py-2.5 px-3">Designation & Rate</th>
                      <th class="py-2.5 px-3">Attendance Status</th>
                      <th class="py-2.5 px-3">Note</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-slate-800/60" id="manual-att-tbody">
                    ${list.map(emp => `
                      <tr class="hover:bg-slate-950/40" data-employee-id="${emp.employee_id}">
                        <td class="py-3 px-3">
                          <div class="font-bold text-white">${emp.name}</div>
                          <div class="text-[11px] text-slate-400">${emp.phone}</div>
                        </td>
                        <td class="py-3 px-3">
                          <div class="text-slate-300">${emp.designation}</div>
                          <div class="text-emerald-400 font-semibold text-[11px]">₹${emp.rate}/${emp.pay_type}</div>
                        </td>
                        <td class="py-3 px-3">
                          <div class="flex items-center gap-2">
                            <label class="flex items-center gap-1 cursor-pointer">
                              <input type="radio" name="att_status_${emp.employee_id}" value="present" ${emp.status === 'present' ? 'checked' : ''} class="text-emerald-500 focus:ring-emerald-500">
                              <span class="text-emerald-400 font-bold">Present</span>
                            </label>
                            <label class="flex items-center gap-1 cursor-pointer">
                              <input type="radio" name="att_status_${emp.employee_id}" value="half_day" ${emp.status === 'half_day' ? 'checked' : ''} class="text-amber-500 focus:ring-amber-500">
                              <span class="text-amber-400 font-bold">½ Day</span>
                            </label>
                            <label class="flex items-center gap-1 cursor-pointer">
                              <input type="radio" name="att_status_${emp.employee_id}" value="absent" ${emp.status === 'absent' ? 'checked' : ''} class="text-rose-500 focus:ring-rose-500">
                              <span class="text-rose-400 font-bold">Absent</span>
                            </label>
                          </div>
                        </td>
                        <td class="py-3 px-3">
                          <input type="text" id="att_note_${emp.employee_id}" value="${emp.note || ''}" placeholder="Optional note"
                            class="w-full px-3 py-1.5 bg-slate-950 border border-slate-800 rounded-lg text-white text-xs">
                        </td>
                      </tr>
                    `).join('')}
                  </tbody>
                </table>
              </div>

              <div class="pt-4 border-t border-slate-800 flex justify-end">
                <button type="submit" class="w-full sm:w-auto py-3 px-8 rounded-xl bg-gradient-to-r from-emerald-600 to-brand-600 hover:from-emerald-500 text-white font-bold text-sm shadow-xl shadow-emerald-500/20 flex items-center justify-center gap-2">
                  <i data-lucide="save" class="w-4 h-4"></i>
                  <span>Save Attendance for ${this.state.selectedDate}</span>
                </button>
              </div>
            </form>
          </div>

        </div>
      `;
      lucide.createIcons();
    } catch (e) {
      console.error(e);
    }
  },

  changeAttendanceDate(newDate) {
    this.state.selectedDate = newDate;
    this.renderOwnerAttendanceMarkerTab(document.getElementById('owner-tab-container'));
  },

  markAllRows(status) {
    const radios = document.querySelectorAll(`input[type="radio"][value="${status}"]`);
    radios.forEach(r => r.checked = true);
  },

  async handleSaveManualAttendance(e) {
    e.preventDefault();
    const rows = document.querySelectorAll('#manual-att-tbody tr');
    const entries = [];

    rows.forEach(row => {
      const empId = row.getAttribute('data-employee-id');
      const checkedRadio = row.querySelector(`input[name="att_status_${empId}"]:checked`);
      const noteInput = document.getElementById(`att_note_${empId}`);

      if (checkedRadio && checkedRadio.value) {
        entries.push({
          employee_id: Number(empId),
          status: checkedRadio.value,
          note: noteInput ? noteInput.value : ''
        });
      }
    });

    try {
      await this.api('/attendance/manual-mark', {
        method: 'POST',
        body: JSON.stringify({
          date: this.state.selectedDate,
          entries
        })
      });

      this.showToast(`Attendance saved for ${entries.length} workers!`, 'success');
      this.renderOwnerAttendanceMarkerTab(document.getElementById('owner-tab-container'));
    } catch (err) {
      console.error(err);
    }
  },

  // ==========================================
  // TAB 4: ADVANCE PAYMENT MANAGEMENT (उचल)
  // ==========================================
  async renderOwnerAdvancesTab(container) {
    container.innerHTML = `
      <div class="flex items-center justify-center py-12">
        <i data-lucide="loader-2" class="w-8 h-8 animate-spin text-amber-500"></i>
      </div>
    `;
    lucide.createIcons();

    try {
      const [advData, empData] = await Promise.all([
        this.api('/advances'),
        this.api('/employees')
      ]);

      const advances = advData.advances || [];
      const employees = empData.employees || [];

      container.innerHTML = `
        <div class="space-y-6">
          
          <!-- Advances Header -->
          <div class="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-slate-900 border border-slate-800 rounded-3xl p-5 shadow-xl">
            <div>
              <h3 class="text-xl font-heading font-bold text-white flex items-center gap-2">
                <i data-lucide="banknote" class="w-5 h-5 text-amber-400"></i>
                <span>Advance Payment Management (उचल व्यवस्थापन)</span>
              </h3>
              <p class="text-xs text-slate-400">Record cash / UPI advance payments given to workers. Advances are automatically deducted from weekly/monthly wage payouts.</p>
            </div>

            <button onclick="app.openGiveAdvanceModal(null, null)" class="w-full sm:w-auto py-2.5 px-5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 text-slate-950 font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-lg shadow-amber-500/20 transition-all">
              <i data-lucide="plus-circle" class="w-4 h-4"></i>
              <span>Give New Advance</span>
            </button>
          </div>

          <!-- Advances Table -->
          <div class="bg-slate-900 border border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xl space-y-4">
            <h4 class="text-sm font-bold text-white flex items-center gap-2">
              <i data-lucide="receipt" class="w-4 h-4 text-amber-400"></i>
              <span>All Advance Records</span>
            </h4>

            ${advances.length === 0 ? `
              <div class="text-center py-10 bg-slate-950/60 rounded-2xl border border-slate-800 text-slate-400">
                <i data-lucide="banknote" class="w-8 h-8 mx-auto text-slate-600 mb-2"></i>
                <p class="font-bold text-white">No Advance Payments Recorded</p>
                <p class="text-xs text-slate-500 mt-1">When you issue advance cash to workers, record it here for auto-deduction.</p>
              </div>
            ` : `
              <div class="overflow-x-auto">
                <table class="w-full text-left text-xs">
                  <thead>
                    <tr class="border-b border-slate-800 text-slate-400 font-bold uppercase text-[10px]">
                      <th class="py-2.5 px-3">Date</th>
                      <th class="py-2.5 px-3">Worker Name</th>
                      <th class="py-2.5 px-3">Amount (₹)</th>
                      <th class="py-2.5 px-3">Payment Mode</th>
                      <th class="py-2.5 px-3">Notes</th>
                      <th class="py-2.5 px-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-slate-800/60">
                    ${advances.map(adv => `
                      <tr class="hover:bg-slate-950/40">
                        <td class="py-3 px-3 text-slate-300">${adv.date}</td>
                        <td class="py-3 px-3 font-bold text-white">${adv.employee_name} <span class="text-[11px] font-normal text-slate-400">(${adv.designation})</span></td>
                        <td class="py-3 px-3 text-rose-400 font-extrabold text-sm">₹${adv.amount}</td>
                        <td class="py-3 px-3">
                          <span class="px-2 py-0.5 rounded-md bg-slate-800 border border-slate-700 text-slate-300 text-[10px] font-semibold">${adv.payment_mode || 'Cash'}</span>
                        </td>
                        <td class="py-3 px-3 text-slate-400">${adv.notes || 'Advance'}</td>
                        <td class="py-3 px-3 text-right">
                          <button onclick="app.deleteAdvance(${adv.id})" class="text-rose-400 hover:text-rose-300 font-semibold text-[11px]">
                            Delete
                          </button>
                        </td>
                      </tr>
                    `).join('')}
                  </tbody>
                </table>
              </div>
            `}
          </div>

        </div>
      `;
      lucide.createIcons();
    } catch (e) {
      console.error(e);
    }
  },

  // MODAL: Issue Advance Payment
  async openGiveAdvanceModal(employeeId = null, employeeName = null) {
    const modal = document.getElementById('modal-container');
    const content = document.getElementById('modal-content');
    if (!modal || !content) return;

    let employees = [];
    try {
      const data = await this.api('/employees');
      employees = data.employees || [];
    } catch (e) {}

    content.innerHTML = `
      <div class="p-6 space-y-4">
        <div class="flex items-center justify-between border-b border-slate-800 pb-3">
          <h3 class="text-base font-heading font-bold text-white flex items-center gap-2">
            <i data-lucide="banknote" class="w-5 h-5 text-amber-400"></i>
            <span>Issue Advance Payment (उचल देणे)</span>
          </h3>
          <button onclick="app.closeModal()" class="text-slate-400 hover:text-white">&times;</button>
        </div>

        <form onsubmit="app.handleSaveAdvance(event)" class="space-y-3 text-xs">
          <div>
            <label class="block font-semibold text-slate-300 mb-1">Select Employee *</label>
            <select id="adv-employee-id" required class="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-white text-xs">
              <option value="">-- Choose Worker --</option>
              ${employees.map(e => `
                <option value="${e.id}" ${employeeId == e.id ? 'selected' : ''}>${e.name} (${e.designation} - ${e.phone})</option>
              `).join('')}
            </select>
          </div>

          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="block font-semibold text-slate-300 mb-1">Advance Amount (₹) *</label>
              <input type="number" id="adv-amount" placeholder="e.g. 1000" required
                class="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-white text-xs focus:outline-none focus:border-amber-500">
            </div>
            <div>
              <label class="block font-semibold text-slate-300 mb-1">Payment Date *</label>
              <input type="date" id="adv-date" value="${new Date().toISOString().split('T')[0]}" required
                class="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-white text-xs">
            </div>
          </div>

          <div>
            <label class="block font-semibold text-slate-300 mb-1">Payment Mode</label>
            <select id="adv-mode" class="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-white text-xs">
              <option value="Cash" selected>Cash (रोख)</option>
              <option value="UPI / PhonePe / GPay">UPI / PhonePe / GPay</option>
              <option value="Bank Transfer">Bank Transfer (बँक खात्यात)</option>
            </select>
          </div>

          <div>
            <label class="block font-semibold text-slate-300 mb-1">Notes / Reason (Optional)</label>
            <input type="text" id="adv-notes" placeholder="e.g. Festival advance, Medical emergency, etc."
              class="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-white text-xs">
          </div>

          <div class="p-3 bg-amber-950/40 border border-amber-800/60 rounded-xl text-[11px] text-amber-300">
            💡 <strong>Note:</strong> This amount will be automatically subtracted from the employee's weekly or monthly salary calculation.
          </div>

          <div class="pt-2">
            <button type="submit" class="w-full py-3 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 text-slate-950 font-bold text-xs shadow-lg shadow-amber-500/20">
              Confirm & Record Advance
            </button>
          </div>
        </form>
      </div>
    `;

    modal.classList.remove('hidden');
    lucide.createIcons();
  },

  async handleSaveAdvance(e) {
    e.preventDefault();
    const employee_id = document.getElementById('adv-employee-id').value;
    const amount = document.getElementById('adv-amount').value;
    const date = document.getElementById('adv-date').value;
    const payment_mode = document.getElementById('adv-mode').value;
    const notes = document.getElementById('adv-notes').value;

    try {
      await this.api('/advances', {
        method: 'POST',
        body: JSON.stringify({ employee_id, amount, date, payment_mode, notes })
      });

      this.showToast(`Advance payment of ₹${amount} recorded!`, 'success');
      this.closeModal();
      
      if (this.state.activeWorkerModalId) {
        this.fetchAndRenderModalCalendar(this.state.activeWorkerModalId);
      } else {
        this.renderOwnerAdvancesTab(document.getElementById('owner-tab-container'));
      }
    } catch (err) {
      console.error(err);
    }
  },

  async deleteAdvance(id) {
    if (!confirm('Remove this advance payment record?')) return;
    try {
      await this.api(`/advances/${id}`, { method: 'DELETE' });
      this.showToast('Advance payment removed', 'info');
      if (this.state.activeWorkerModalId) {
        this.fetchAndRenderModalCalendar(this.state.activeWorkerModalId);
      } else {
        this.renderOwnerAdvancesTab(document.getElementById('owner-tab-container'));
      }
    } catch (e) {
      console.error(e);
    }
  },

  // ==========================================
  // TAB 5: CLIENT MANAGEMENT (Module 2)
  // ==========================================
  async renderOwnerClientsTab(container) {
    container.innerHTML = `
      <div class="flex items-center justify-center py-12">
        <i data-lucide="loader-2" class="w-8 h-8 animate-spin text-amber-500"></i>
      </div>
    `;
    lucide.createIcons();

    try {
      const data = await this.api('/clients');
      const clients = data.clients || [];

      container.innerHTML = `
        <div class="space-y-6">
          
          <!-- Clients Header -->
          <div class="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-slate-900 border border-slate-800 rounded-3xl p-5 shadow-xl">
            <div>
              <h3 class="text-xl font-heading font-bold text-white flex items-center gap-2">
                <i data-lucide="tractor" class="w-5 h-5 text-amber-400"></i>
                <span>Module 2: Client Management (ग्राहक व्यवस्थापन)</span>
              </h3>
              <p class="text-xs text-slate-400">Manage client details, agricultural contracts, deadlines, and deal payment balances</p>
            </div>

            <button onclick="app.openAddClientModal()" class="w-full sm:w-auto py-2.5 px-5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 text-slate-950 font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-lg shadow-amber-500/20 transition-all">
              <i data-lucide="plus" class="w-4 h-4"></i>
              <span>Add New Client</span>
            </button>
          </div>

          <!-- Clients Grid -->
          <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            ${clients.length === 0 ? `
              <div class="col-span-full text-center py-12 bg-slate-950/60 rounded-3xl border border-slate-800 text-slate-400">
                <i data-lucide="tractor" class="w-10 h-10 mx-auto text-slate-600 mb-2"></i>
                <p class="font-bold text-white">No Client Contracts Added Yet</p>
                <p class="text-xs text-slate-500 mt-1">Click "Add New Client" above to record client projects, site addresses, deadlines & payment deals.</p>
              </div>
            ` : clients.map(client => `
              <div class="bg-slate-900 border border-slate-800 hover:border-slate-700 rounded-3xl p-5 shadow-xl flex flex-col justify-between gap-4 transition-all">
                
                <div>
                  <div class="flex items-start justify-between gap-2">
                    <div>
                      <h4 class="text-base font-heading font-bold text-white leading-tight">${client.name}</h4>
                      <p class="text-xs text-slate-400">${client.phone || 'No phone'}</p>
                    </div>
                    <span class="px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                      client.status === 'Completed' ? 'bg-emerald-950 text-emerald-400 border border-emerald-700' :
                      client.status === 'In Progress' ? 'bg-sky-950 text-sky-400 border border-sky-700' :
                      'bg-amber-950 text-amber-400 border border-amber-700'
                    }">
                      ${client.status}
                    </span>
                  </div>

                  <div class="mt-3 p-3 rounded-2xl bg-slate-950 border border-slate-800/80 space-y-2 text-xs">
                    <div>
                      <span class="text-slate-500 text-[11px] block">Work / Project:</span>
                      <p class="font-semibold text-slate-200">${client.work_description}</p>
                    </div>
                    
                    ${client.address ? `
                      <div>
                        <span class="text-slate-500 text-[11px] block">Site Location:</span>
                        <p class="text-slate-300">${client.address}</p>
                      </div>
                    ` : ''}

                    <div class="grid grid-cols-2 gap-2 pt-1 border-t border-slate-800/60">
                      <div>
                        <span class="text-slate-500 text-[11px] block">Start Date:</span>
                        <p class="text-slate-300 font-medium">${client.start_date || 'N/A'}</p>
                      </div>
                      <div>
                        <span class="text-slate-500 text-[11px] block">Deadline:</span>
                        <p class="text-amber-400 font-medium">${client.deadline || 'No deadline'}</p>
                      </div>
                    </div>
                  </div>

                  <!-- Payment Deal Status Box -->
                  <div class="mt-3 grid grid-cols-3 gap-2 text-center p-2.5 rounded-xl bg-slate-950/80 border border-slate-800 text-[11px]">
                    <div>
                      <span class="text-slate-500 block">Total Deal</span>
                      <strong class="text-white">₹${client.deal_amount}</strong>
                    </div>
                    <div>
                      <span class="text-slate-500 block">Received</span>
                      <strong class="text-emerald-400">₹${client.paid_amount}</strong>
                    </div>
                    <div>
                      <span class="text-slate-500 block">Due Balance</span>
                      <strong class="text-rose-400">₹${client.pending_balance}</strong>
                    </div>
                  </div>
                </div>

                <!-- Action Buttons -->
                <div class="flex items-center gap-2 pt-2 border-t border-slate-800">
                  <button onclick="app.openEditClientModal(${JSON.stringify(client).replace(/"/g, '&quot;')})" class="flex-1 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs border border-slate-700 flex items-center justify-center gap-1">
                    <i data-lucide="edit" class="w-3.5 h-3.5"></i>
                    <span>Edit</span>
                  </button>
                  <button onclick="app.deleteClient(${client.id}, '${client.name}')" class="py-1.5 px-3 rounded-xl bg-rose-950/60 hover:bg-rose-900 text-rose-300 font-semibold text-xs border border-rose-800/60 flex items-center justify-center gap-1">
                    <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
                    <span>Delete</span>
                  </button>
                </div>

              </div>
            `).join('')}
          </div>

        </div>
      `;
      lucide.createIcons();
    } catch (e) {
      console.error(e);
    }
  },

  // MODAL: Add Client
  openAddClientModal() {
    const modal = document.getElementById('modal-container');
    const content = document.getElementById('modal-content');
    if (!modal || !content) return;

    content.innerHTML = `
      <div class="p-6 space-y-4">
        <div class="flex items-center justify-between border-b border-slate-800 pb-3">
          <h3 class="text-base font-heading font-bold text-white flex items-center gap-2">
            <i data-lucide="tractor" class="w-5 h-5 text-amber-400"></i>
            <span>Add Client Project (नवीन ग्राहक)</span>
          </h3>
          <button onclick="app.closeModal()" class="text-slate-400 hover:text-white">&times;</button>
        </div>

        <form onsubmit="app.handleAddClient(event)" class="space-y-3 text-xs">
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="block font-semibold text-slate-300 mb-1">Client Name *</label>
              <input type="text" id="add-client-name" placeholder="e.g. Ramesh Shinde" required
                class="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-white text-xs focus:outline-none focus:border-amber-500">
            </div>
            <div>
              <label class="block font-semibold text-slate-300 mb-1">Contact Phone</label>
              <input type="text" id="add-client-phone" placeholder="e.g. 9822000000"
                class="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-white text-xs">
            </div>
          </div>

          <div>
            <label class="block font-semibold text-slate-300 mb-1">Work Description *</label>
            <input type="text" id="add-client-work" placeholder="e.g. 10 Acre Sugarcane Harvesting & Tractor Plowing" required
              class="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-white text-xs focus:outline-none focus:border-amber-500">
          </div>

          <div>
            <label class="block font-semibold text-slate-300 mb-1">Site / Farm Address</label>
            <input type="text" id="add-client-address" placeholder="e.g. Plot No 12, Village Shivnagar, Baramati"
              class="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-white text-xs">
          </div>

          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="block font-semibold text-slate-300 mb-1">Start Date</label>
              <input type="date" id="add-client-start" value="${new Date().toISOString().split('T')[0]}"
                class="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-white text-xs">
            </div>
            <div>
              <label class="block font-semibold text-slate-300 mb-1">Work Deadline</label>
              <input type="date" id="add-client-deadline"
                class="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-white text-xs">
            </div>
          </div>

          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="block font-semibold text-slate-300 mb-1">Total Deal Amount (₹) *</label>
              <input type="number" id="add-client-deal" placeholder="e.g. 50000" required
                class="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-white text-xs focus:outline-none focus:border-amber-500">
            </div>
            <div>
              <label class="block font-semibold text-slate-300 mb-1">Advance / Paid Amount (₹)</label>
              <input type="number" id="add-client-paid" placeholder="e.g. 15000" value="0"
                class="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-white text-xs">
            </div>
          </div>

          <div>
            <label class="block font-semibold text-slate-300 mb-1">Project Status</label>
            <select id="add-client-status" class="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-white text-xs">
              <option value="In Progress" selected>In Progress (काम चालू आहे)</option>
              <option value="Completed">Completed (पूर्ण झाले)</option>
              <option value="On Hold">On Hold (प्रलंबित)</option>
            </select>
          </div>

          <div class="pt-3">
            <button type="submit" class="w-full py-3 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 text-slate-950 font-bold text-xs shadow-lg shadow-amber-500/20">
              Save Client Deal
            </button>
          </div>
        </form>
      </div>
    `;

    modal.classList.remove('hidden');
    lucide.createIcons();
  },

  async handleAddClient(e) {
    e.preventDefault();
    const name = document.getElementById('add-client-name').value;
    const phone = document.getElementById('add-client-phone').value;
    const work_description = document.getElementById('add-client-work').value;
    const address = document.getElementById('add-client-address').value;
    const start_date = document.getElementById('add-client-start').value;
    const deadline = document.getElementById('add-client-deadline').value;
    const deal_amount = document.getElementById('add-client-deal').value;
    const paid_amount = document.getElementById('add-client-paid').value;
    const status = document.getElementById('add-client-status').value;

    try {
      await this.api('/clients', {
        method: 'POST',
        body: JSON.stringify({
          name, phone, work_description, address, start_date, deadline, deal_amount, paid_amount, status
        })
      });

      this.showToast(`Client ${name} added successfully!`, 'success');
      this.closeModal();
      this.renderOwnerClientsTab(document.getElementById('owner-tab-container'));
    } catch (err) {
      console.error(err);
    }
  },

  // MODAL: Edit Client
  openEditClientModal(client) {
    const modal = document.getElementById('modal-container');
    const content = document.getElementById('modal-content');
    if (!modal || !content) return;

    content.innerHTML = `
      <div class="p-6 space-y-4">
        <div class="flex items-center justify-between border-b border-slate-800 pb-3">
          <h3 class="text-base font-heading font-bold text-white flex items-center gap-2">
            <i data-lucide="edit" class="w-5 h-5 text-amber-400"></i>
            <span>Edit Client Deal</span>
          </h3>
          <button onclick="app.closeModal()" class="text-slate-400 hover:text-white">&times;</button>
        </div>

        <form onsubmit="app.handleUpdateClient(event, ${client.id})" class="space-y-3 text-xs">
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="block font-semibold text-slate-300 mb-1">Client Name</label>
              <input type="text" id="edit-client-name" value="${client.name}" required
                class="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-white text-xs">
            </div>
            <div>
              <label class="block font-semibold text-slate-300 mb-1">Contact Phone</label>
              <input type="text" id="edit-client-phone" value="${client.phone || ''}"
                class="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-white text-xs">
            </div>
          </div>

          <div>
            <label class="block font-semibold text-slate-300 mb-1">Work Description</label>
            <input type="text" id="edit-client-work" value="${client.work_description}" required
              class="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-white text-xs">
          </div>

          <div>
            <label class="block font-semibold text-slate-300 mb-1">Site / Farm Address</label>
            <input type="text" id="edit-client-address" value="${client.address || ''}"
              class="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-white text-xs">
          </div>

          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="block font-semibold text-slate-300 mb-1">Start Date</label>
              <input type="date" id="edit-client-start" value="${client.start_date || ''}"
                class="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-white text-xs">
            </div>
            <div>
              <label class="block font-semibold text-slate-300 mb-1">Deadline</label>
              <input type="date" id="edit-client-deadline" value="${client.deadline || ''}"
                class="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-white text-xs">
            </div>
          </div>

          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="block font-semibold text-slate-300 mb-1">Total Deal Amount (₹)</label>
              <input type="number" id="edit-client-deal" value="${client.deal_amount}" required
                class="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-white text-xs">
            </div>
            <div>
              <label class="block font-semibold text-slate-300 mb-1">Paid Amount (₹)</label>
              <input type="number" id="edit-client-paid" value="${client.paid_amount}" required
                class="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-white text-xs">
            </div>
          </div>

          <div>
            <label class="block font-semibold text-slate-300 mb-1">Status</label>
            <select id="edit-client-status" class="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-white text-xs">
              <option value="In Progress" ${client.status === 'In Progress' ? 'selected' : ''}>In Progress</option>
              <option value="Completed" ${client.status === 'Completed' ? 'selected' : ''}>Completed</option>
              <option value="On Hold" ${client.status === 'On Hold' ? 'selected' : ''}>On Hold</option>
            </select>
          </div>

          <div class="pt-3">
            <button type="submit" class="w-full py-3 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 text-slate-950 font-bold text-xs">
              Update Client Details
            </button>
          </div>
        </form>
      </div>
    `;

    modal.classList.remove('hidden');
    lucide.createIcons();
  },

  async handleUpdateClient(e, id) {
    e.preventDefault();
    const name = document.getElementById('edit-client-name').value;
    const phone = document.getElementById('edit-client-phone').value;
    const work_description = document.getElementById('edit-client-work').value;
    const address = document.getElementById('edit-client-address').value;
    const start_date = document.getElementById('edit-client-start').value;
    const deadline = document.getElementById('edit-client-deadline').value;
    const deal_amount = document.getElementById('edit-client-deal').value;
    const paid_amount = document.getElementById('edit-client-paid').value;
    const status = document.getElementById('edit-client-status').value;

    try {
      await this.api(`/clients/${id}`, {
        method: 'PUT',
        body: JSON.stringify({
          name, phone, work_description, address, start_date, deadline, deal_amount, paid_amount, status
        })
      });

      this.showToast('Client details updated', 'success');
      this.closeModal();
      this.renderOwnerClientsTab(document.getElementById('owner-tab-container'));
    } catch (err) {
      console.error(err);
    }
  },

  async deleteClient(id, name) {
    if (!confirm(`Delete client record "${name}"?`)) return;
    try {
      await this.api(`/clients/${id}`, { method: 'DELETE' });
      this.showToast(`Client "${name}" removed`, 'success');
      this.renderOwnerClientsTab(document.getElementById('owner-tab-container'));
    } catch (err) {
      console.error(err);
    }
  },

  // ==========================================
  // TAB 6: COMPANY INFO & SETTINGS
  // ==========================================
  async renderOwnerCompanyTab(container) {
    const company = this.state.company || {};

    container.innerHTML = `
      <div class="bg-slate-900 border border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xl max-w-2xl mx-auto space-y-6">
        <div>
          <h3 class="text-xl font-heading font-bold text-white flex items-center gap-2">
            <i data-lucide="building" class="w-5 h-5 text-amber-400"></i>
            <span>Company Profile & Contact Information</span>
          </h3>
          <p class="text-xs text-slate-400">Customize the company information shown on landing page & receipts</p>
        </div>

        <form onsubmit="app.handleSaveCompanySettings(event)" class="space-y-4 text-xs">
          <div>
            <label class="block font-semibold text-slate-300 mb-1">Company Name</label>
            <input type="text" id="set-company-name" value="${company.company_name || 'Ram Laxmi Agriculture Services'}" required
              class="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-white text-xs">
          </div>

          <div>
            <label class="block font-semibold text-slate-300 mb-1">Marathi Display Name</label>
            <input type="text" id="set-marathi-name" value="${company.marathi_name || 'राम लक्ष्मी कृषी सेवा'}"
              class="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-white text-xs">
          </div>

          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="block font-semibold text-slate-300 mb-1">Owner Name</label>
              <input type="text" id="set-owner-name" value="${company.owner_name || 'Rohit'}" required
                class="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-white text-xs">
            </div>
            <div>
              <label class="block font-semibold text-slate-300 mb-1">Contact Phone</label>
              <input type="text" id="set-contact-phone" value="${company.contact_phone || '+91 98765 43210'}" required
                class="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-white text-xs">
            </div>
          </div>

          <div>
            <label class="block font-semibold text-slate-300 mb-1">Address / Site Office Location</label>
            <textarea id="set-address" rows="2" class="w-full px-3.5 py-2 bg-slate-950 border border-slate-800 rounded-xl text-white text-xs">${company.address || 'Near APMC Market, Agriculture Hub, Maharashtra, India'}</textarea>
          </div>

          <div>
            <label class="block font-semibold text-slate-300 mb-1">Services Offered</label>
            <input type="text" id="set-services" value="${company.services || 'Tractor Services, Crop Harvesting, Labor Contracting, Drip Irrigation & Farm Machinery'}"
              class="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-white text-xs">
          </div>

          <div class="pt-2">
            <button type="submit" class="w-full py-3 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 text-slate-950 font-bold text-xs shadow-lg shadow-amber-500/20">
              Save Company Profile
            </button>
          </div>
        </form>
      </div>
    `;
    lucide.createIcons();
  },

  async handleSaveCompanySettings(e) {
    e.preventDefault();
    const settings = {
      company_name: document.getElementById('set-company-name').value,
      marathi_name: document.getElementById('set-marathi-name').value,
      owner_name: document.getElementById('set-owner-name').value,
      contact_phone: document.getElementById('set-contact-phone').value,
      address: document.getElementById('set-address').value,
      services: document.getElementById('set-services').value
    };

    try {
      await this.api('/company', {
        method: 'PUT',
        body: JSON.stringify(settings)
      });
      this.state.company = settings;
      this.showToast('Company profile saved successfully!', 'success');
      this.renderHeader();
    } catch (err) {
      console.error(err);
    }
  },

  // ==========================================
  // TOP-LEVEL FEATURE: WHATSAPP PAY SLIP SHARING
  // ==========================================
  shareSalaryOnWhatsApp(name, phone, month, days, rate, gross, advance, net) {
    const text = 
      `🌾 *राम लक्ष्मी कृषी सेवा - पगार पावती (Salary Slip)* 🌾\n\n` +
      `👤 *कामगार नाव:* ${name}\n` +
      `📱 *फोन:* ${phone}\n` +
      `📅 *महिना:* ${month}\n` +
      `--------------------------------\n` +
      `✅ *एकूण कामाचे दिवस:* ${days} दिवस\n` +
      `💵 *पगार दर:* ₹${rate}\n` +
      `💰 *एकूण रक्कम (Gross):* ₹${gross}\n` +
      `🔻 *उचल वजा (Advance):* -₹${advance}\n` +
      `--------------------------------\n` +
      `🌟 *शिल्लक देय पगार (Net Pay):* *₹${net}*\n` +
      `--------------------------------\n` +
      `👑 *मालक:* रोहित (+91 98765 43210)\n` +
      `📍 *राम लक्ष्मी कृषी सेवा*`;

    const encoded = encodeURIComponent(text);
    const cleanPhone = phone ? phone.replace(/[^0-9]/g, '') : '';
    const url = cleanPhone.length >= 10 
      ? `https://wa.me/91${cleanPhone.slice(-10)}?text=${encoded}`
      : `https://wa.me/?text=${encoded}`;

    window.open(url, '_blank');
  },

  // ==========================================
  // TOP-LEVEL FEATURE: PRINTABLE SALARY VOUCHER (PDF STYLE)
  // ==========================================
  printSalaryVoucher(name, phone, designation, month, days, rate, gross, advance, net) {
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      this.showToast('Please allow popups to view printable voucher', 'error');
      return;
    }

    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>Payment Voucher - ${name} (${month})</title>
        <style>
          body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; padding: 30px; color: #1e293b; }
          .voucher { max-width: 650px; margin: 0 auto; border: 2px solid #0f172a; padding: 25px; border-radius: 12px; }
          .header { text-align: center; border-bottom: 2px dashed #94a3b8; padding-bottom: 15px; margin-bottom: 20px; }
          .header h1 { margin: 0; color: #15803d; font-size: 24px; text-transform: uppercase; }
          .header h2 { margin: 4px 0 0 0; color: #475569; font-size: 16px; }
          .header p { margin: 4px 0 0 0; color: #64748b; font-size: 12px; }
          .badge { display: inline-block; background: #dcfce7; color: #166534; font-weight: bold; padding: 4px 12px; border-radius: 20px; font-size: 12px; margin-top: 8px; }
          .grid { display: flex; justify-content: space-between; margin-bottom: 15px; font-size: 13px; }
          table { width: 100%; border-collapse: collapse; margin: 20px 0; font-size: 14px; }
          th, td { border: 1px solid #cbd5e1; padding: 10px 12px; text-align: left; }
          th { background-color: #f1f5f9; color: #334155; }
          .net-row { background-color: #f0fdf4; font-weight: bold; font-size: 16px; color: #15803d; }
          .signatures { display: flex; justify-content: space-between; margin-top: 50px; padding-top: 10px; }
          .sig-line { border-top: 1px solid #64748b; width: 180px; text-align: center; font-size: 12px; padding-top: 5px; color: #475569; }
          @media print {
            body { padding: 0; }
            button { display: none; }
          }
        </style>
      </head>
      <body>
        <div class="voucher">
          <div class="header">
            <h1>🌾 Ram Laxmi Agriculture Services 🌾</h1>
            <h2>राम लक्ष्मी कृषी सेवा - पगार व उचल पावती</h2>
            <p>APMC Market, Agriculture Hub, Maharashtra | Contact: +91 98765 43210</p>
            <span class="badge">Official Staff Payment Voucher</span>
          </div>

          <div class="grid">
            <div>
              <strong>Worker / कामगार:</strong> ${name}<br>
              <strong>Designation / पद:</strong> ${designation || 'Field Worker'}<br>
              <strong>Phone / फोन:</strong> ${phone}
            </div>
            <div style="text-align: right;">
              <strong>Statement Month:</strong> ${month}<br>
              <strong>Date Issued:</strong> ${new Date().toLocaleDateString('en-IN')}<br>
              <strong>Voucher No:</strong> RLA-${Date.now().toString().slice(-6)}
            </div>
          </div>

          <table>
            <thead>
              <tr>
                <th>Description / तपशील</th>
                <th>Units / Days</th>
                <th>Rate / दर</th>
                <th style="text-align: right;">Amount (₹)</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Days Worked / हजर कामाचे दिवस</td>
                <td>${days} Days</td>
                <td>₹${rate}</td>
                <td style="text-align: right;">₹${gross}</td>
              </tr>
              <tr style="color: #dc2626;">
                <td>Advance Cash Deductions (उचल रक्कम वजा)</td>
                <td>-</td>
                <td>-</td>
                <td style="text-align: right;">- ₹${advance}</td>
              </tr>
              <tr class="net-row">
                <td colspan="3">Net Amount Paid / शिल्लक पगार (Take-Home):</td>
                <td style="text-align: right;">₹${net}</td>
              </tr>
            </tbody>
          </table>

          <div class="signatures">
            <div class="sig-line">
              कामगार सही / अंगठा<br>(Worker Signature)
            </div>
            <div class="sig-line">
              मालक सही - रोहित<br>(Authorized Signatory - Rohit)
            </div>
          </div>
        </div>

        <div style="text-align: center; margin-top: 25px;">
          <button onclick="window.print()" style="background: #16a34a; color: white; border: none; padding: 10px 24px; border-radius: 8px; font-weight: bold; cursor: pointer; font-size: 14px;">
            🖨️ Print / Save as PDF
          </button>
        </div>
      </body>
      </html>
    `;

    printWindow.document.write(html);
    printWindow.document.close();
  },

  // ==========================================
  // PWA INSTALL APP PROMPT
  // ==========================================
  promptInstallPWA() {
    if (this.state.deferredInstallPrompt) {
      this.state.deferredInstallPrompt.prompt();
      this.state.deferredInstallPrompt.userChoice.then((choiceResult) => {
        if (choiceResult.outcome === 'accepted') {
          this.showToast('App installed on phone successfully!', 'success');
        }
        this.state.deferredInstallPrompt = null;
      });
    } else {
      alert('To install on Android:\n1. Tap the 3 dots (⋮) in Chrome\n2. Tap "Add to Home screen" / "Install App"');
    }
  }
};

// Listen for PWA install event
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  app.state.deferredInstallPrompt = e;
  console.log('PWA ready for mobile install');
});

// Start application when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
  app.init();
});

