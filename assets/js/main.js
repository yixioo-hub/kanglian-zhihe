/* ==========================================================================
   康联智和 · 品牌官网交互
   原生 JavaScript，无任何第三方依赖。
   ========================================================================== */
(function () {
  'use strict';

  var root = document.documentElement;
  var config = window.KLZH_CONFIG || {};
  var prefersReducedMotion = function () {
    return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  };

  /* ------------------------------------------------------------------
     1. 站点配置：邮箱 / 电话 / 地址 / 备案号
     ------------------------------------------------------------------ */
  function applyConfig() {
    var values = {
      email: String(config.email || '').trim(),
      phone: String(config.phone || '').trim(),
      address: String(config.address || '').trim(),
      icp: String(config.icp || '').trim()
    };

    ['phone', 'address', 'icp'].forEach(function (key) {
      document.querySelectorAll('[data-config-item="' + key + '"]').forEach(function (item) {
        item.hidden = !values[key];
      });
    });

    document.querySelectorAll('[data-config]').forEach(function (el) {
      var key = el.getAttribute('data-config');
      var value = values[key];
      if (!value) return;

      if (el.tagName === 'A') {
        if (key === 'email') {
          el.href = 'mailto:' + value;
        } else if (key === 'phone') {
          el.href = 'tel:' + value.replace(/[^\d+]/g, '');
        } else if (key === 'icp') {
          el.href = 'https://beian.miit.gov.cn/';
          el.target = '_blank';
          el.rel = 'noopener';
        }
      }
      el.textContent = value;
    });

    return values;
  }

  var siteConfig = applyConfig();

  /* ------------------------------------------------------------------
     2. 移动端导航
     ------------------------------------------------------------------ */
  var header = document.getElementById('site-header');
  var menuToggle = document.querySelector('.menu-toggle');
  var primaryNav = document.getElementById('primary-nav');
  var desktopQuery = window.matchMedia('(min-width: 901px)');

  function setMenu(open, restoreFocus) {
    if (!header || !menuToggle) return;
    header.classList.toggle('nav-open', open);
    document.body.classList.toggle('nav-open', open);
    menuToggle.setAttribute('aria-expanded', String(open));
    menuToggle.setAttribute('aria-label', open ? '关闭菜单' : '打开菜单');

    if (open) {
      var firstLink = primaryNav ? primaryNav.querySelector('a') : null;
      if (firstLink) {
        window.requestAnimationFrame(function () {
          firstLink.focus({ preventScroll: true });
        });
      }
    } else if (restoreFocus) {
      menuToggle.focus({ preventScroll: true });
    }
  }

  if (menuToggle && primaryNav) {
    menuToggle.addEventListener('click', function () {
      var isOpen = menuToggle.getAttribute('aria-expanded') === 'true';
      setMenu(!isOpen, isOpen);
    });

    primaryNav.querySelectorAll('a').forEach(function (link) {
      link.addEventListener('click', function () {
        setMenu(false);
      });
    });

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && menuToggle.getAttribute('aria-expanded') === 'true') {
        setMenu(false, true);
      }
    });

    document.addEventListener('click', function (event) {
      var isOpen = menuToggle.getAttribute('aria-expanded') === 'true';
      if (!isOpen) return;
      if (primaryNav.contains(event.target) || menuToggle.contains(event.target)) return;
      setMenu(false);
    });

    var onBreakpointChange = function (event) {
      if (event.matches) setMenu(false);
    };
    if (desktopQuery.addEventListener) {
      desktopQuery.addEventListener('change', onBreakpointChange);
    } else if (desktopQuery.addListener) {
      desktopQuery.addListener(onBreakpointChange);
    }
  }

  /* ------------------------------------------------------------------
     3. 业务版图：可访问的手风琴
     ------------------------------------------------------------------ */
  var divisions = Array.prototype.slice.call(document.querySelectorAll('.division'));

  function setDivisionState(division, open) {
    var trigger = division.querySelector('.division__trigger');
    var panel = division.querySelector('.division__panel');
    if (!trigger || !panel) return;

    division.classList.toggle('is-open', open);
    trigger.setAttribute('aria-expanded', String(open));
    if (open) {
      panel.removeAttribute('inert');
    } else {
      panel.setAttribute('inert', '');
    }
  }

  if (divisions.length) {
    var triggers = divisions.map(function (division) {
      return division.querySelector('.division__trigger');
    });

    divisions.forEach(function (division, index) {
      var trigger = triggers[index];
      var initialOpen = trigger.getAttribute('aria-expanded') === 'true';
      setDivisionState(division, initialOpen);

      trigger.addEventListener('click', function () {
        var isOpen = trigger.getAttribute('aria-expanded') === 'true';
        divisions.forEach(function (item) {
          setDivisionState(item, item === division ? !isOpen : false);
        });
      });

      trigger.addEventListener('keydown', function (event) {
        var current = triggers.indexOf(trigger);
        var next = null;
        if (event.key === 'ArrowDown') next = (current + 1) % triggers.length;
        else if (event.key === 'ArrowUp') next = (current - 1 + triggers.length) % triggers.length;
        else if (event.key === 'Home') next = 0;
        else if (event.key === 'End') next = triggers.length - 1;
        if (next === null) return;
        event.preventDefault();
        triggers[next].focus();
      });
    });

    // 页脚业务链接：打开对应板块后再滚动到该板块
    document.querySelectorAll('[data-open-division]').forEach(function (link) {
      link.addEventListener('click', function (event) {
        event.preventDefault();
        var index = Number(link.getAttribute('data-open-division'));
        var target = divisions[index];
        if (!target) return;
        divisions.forEach(function (item) {
          setDivisionState(item, item === target);
        });
        if (window.history && window.history.replaceState) {
          window.history.replaceState(null, '', '#business');
        }
        // 等待其他板块收起后再定位，避免滚动位置随风琴高度变化而偏移
        window.setTimeout(function () {
          var headerHeight = header ? header.offsetHeight : 0;
          var top = target.getBoundingClientRect().top + window.pageYOffset - headerHeight - 28;
          window.scrollTo({
            top: Math.max(0, top),
            behavior: prefersReducedMotion() ? 'auto' : 'smooth'
          });
        }, 580);
      });
    });
  }

  /* ------------------------------------------------------------------
     4. 滚动进阶、导航高亮、回到顶部
     ------------------------------------------------------------------ */
  var progressBar = document.getElementById('scroll-progress');
  var toTopButton = document.getElementById('to-top');
  var navLinks = Array.prototype.slice.call(document.querySelectorAll('.nav-link'));
  var trackedSections = Array.prototype.slice.call(document.querySelectorAll('main section[id]'));
  var scrollTicking = false;

  function onScrollFrame() {
    scrollTicking = false;
    var y = window.pageYOffset || window.scrollY || 0;

    if (header) header.classList.toggle('is-scrolled', y > 14);
    if (toTopButton) toTopButton.classList.toggle('is-visible', y > 620);

    if (progressBar) {
      var max = root.scrollHeight - window.innerHeight;
      var ratio = max > 0 ? Math.min(Math.max(y / max, 0), 1) : 0;
      progressBar.style.transform = 'scaleX(' + ratio.toFixed(4) + ')';
    }

    var currentId = 'home';
    var probe = y + window.innerHeight * 0.34;
    trackedSections.forEach(function (section) {
      if (section.offsetTop <= probe) currentId = section.id;
    });
    if (window.innerHeight + y >= root.scrollHeight - 4) currentId = 'contact';

    navLinks.forEach(function (link) {
      var isActive = link.getAttribute('href') === '#' + currentId;
      link.classList.toggle('is-active', isActive);
      if (isActive) {
        link.setAttribute('aria-current', 'location');
      } else {
        link.removeAttribute('aria-current');
      }
    });
  }

  function requestScrollFrame() {
    if (scrollTicking) return;
    scrollTicking = true;
    window.requestAnimationFrame(onScrollFrame);
  }

  window.addEventListener('scroll', requestScrollFrame, { passive: true });
  window.addEventListener('resize', requestScrollFrame);
  window.addEventListener('load', requestScrollFrame);
  onScrollFrame();

  if (toTopButton) {
    toTopButton.addEventListener('click', function () {
      window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
    });
  }

  /* ------------------------------------------------------------------
     5. 滚动显现动画
     ------------------------------------------------------------------ */
  var revealElements = Array.prototype.slice.call(document.querySelectorAll('[data-reveal]'));
  if (revealElements.length && 'IntersectionObserver' in window && !prefersReducedMotion()) {
    var revealObserver = new IntersectionObserver(function (entries, observer) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -6% 0px' });

    var viewportHeight = window.innerHeight || root.clientHeight;
    revealElements.forEach(function (el) {
      var rect = el.getBoundingClientRect();
      if (rect.top < viewportHeight * 0.94 && rect.bottom > 0) {
        el.classList.add('is-visible');
      } else {
        revealObserver.observe(el);
      }
    });
    root.classList.add('has-reveal');
  }

  /* ------------------------------------------------------------------
     6. 数据滚动计数
     ------------------------------------------------------------------ */
  var counters = Array.prototype.slice.call(document.querySelectorAll('[data-count]'));

  function animateCounter(el) {
    var target = parseInt(el.getAttribute('data-count'), 10);
    if (isNaN(target)) return;
    var pad = Math.max(2, String(target).length);
    var startTime = null;
    var duration = 1500;
    var format = function (value) {
      return String(value).padStart(pad, '0');
    };
    var step = function (timestamp) {
      if (startTime === null) startTime = timestamp;
      var progress = Math.min((timestamp - startTime) / duration, 1);
      var eased = 1 - Math.pow(1 - progress, 3);
      el.textContent = format(Math.round(target * eased));
      if (progress < 1) {
        window.requestAnimationFrame(step);
      } else {
        el.textContent = format(target);
      }
    };
    window.requestAnimationFrame(step);
  }

  if (counters.length && 'IntersectionObserver' in window && !prefersReducedMotion()) {
    var counterObserver = new IntersectionObserver(function (entries, observer) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        animateCounter(entry.target);
        observer.unobserve(entry.target);
      });
    }, { threshold: 0.45 });
    counters.forEach(function (el) {
      counterObserver.observe(el);
    });
  }

  /* ------------------------------------------------------------------
     7. 首屏插画轻微视差（仅精细指针设备）
     ------------------------------------------------------------------ */
  var heroArt = document.querySelector('.hero-art');
  if (heroArt && window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches && !prefersReducedMotion()) {
    var frame = heroArt.querySelector('.hero-art__frame');
    var floatCards = Array.prototype.slice.call(heroArt.querySelectorAll('.float-card'));
    var parallaxFrame = 0;

    heroArt.addEventListener('pointermove', function (event) {
      if (parallaxFrame) window.cancelAnimationFrame(parallaxFrame);
      var rect = heroArt.getBoundingClientRect();
      var offsetX = (event.clientX - rect.left) / rect.width - 0.5;
      var offsetY = (event.clientY - rect.top) / rect.height - 0.5;

      parallaxFrame = window.requestAnimationFrame(function () {
        var px = Math.max(-0.5, Math.min(0.5, offsetX));
        var py = Math.max(-0.5, Math.min(0.5, offsetY));
        if (frame) {
          frame.style.transform = 'translate3d(' + (px * -7).toFixed(2) + 'px, ' + (py * -7).toFixed(2) + 'px, 0)';
        }
        floatCards.forEach(function (card, index) {
          var depth = index === 0 ? 14 : -12;
          card.style.translate = (px * depth).toFixed(2) + 'px ' + (py * depth * 0.7).toFixed(2) + 'px';
        });
      });
    });

    var resetParallax = function () {
      if (parallaxFrame) window.cancelAnimationFrame(parallaxFrame);
      if (frame) frame.style.transform = '';
      floatCards.forEach(function (card) {
        card.style.translate = '';
      });
    };
    heroArt.addEventListener('pointerleave', resetParallax);
    heroArt.addEventListener('pointercancel', resetParallax);
  }

  /* ------------------------------------------------------------------
     8. 复制邮箱
     ------------------------------------------------------------------ */
  var toast = document.getElementById('toast');
  var toastTimer = 0;

  function showToast(message) {
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add('is-visible');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () {
      toast.classList.remove('is-visible');
    }, 2600);
  }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).then(function () {
        return true;
      }).catch(function () {
        return legacyCopy(text);
      });
    }
    return Promise.resolve(legacyCopy(text));
  }

  function legacyCopy(text) {
    var helper = document.createElement('textarea');
    helper.value = text;
    helper.setAttribute('readonly', '');
    helper.style.position = 'fixed';
    helper.style.top = '-1000px';
    helper.style.opacity = '0';
    document.body.appendChild(helper);
    helper.select();
    var succeeded = false;
    try {
      succeeded = document.execCommand('copy');
    } catch (error) {
      succeeded = false;
    }
    helper.remove();
    return succeeded;
  }

  var copyButton = document.querySelector('[data-copy-email]');
  if (copyButton) {
    copyButton.addEventListener('click', function () {
      if (!siteConfig.email) {
        showToast('邮箱地址尚未配置，请稍后再试');
        return;
      }
      copyText(siteConfig.email).then(function (succeeded) {
        if (!succeeded) {
          showToast('复制失败，请手动复制邮箱地址');
          return;
        }
        copyButton.classList.add('is-copied');
        copyButton.setAttribute('aria-label', '邮箱地址已复制');
        showToast('邮箱地址已复制');
        window.setTimeout(function () {
          copyButton.classList.remove('is-copied');
          copyButton.setAttribute('aria-label', '复制邮箱地址');
        }, 2000);
      });
    });
  }

  /* ------------------------------------------------------------------
     9. 咨询表单：校验后生成邮件（mailto），不依赖后端
     ------------------------------------------------------------------ */
  var form = document.getElementById('contact-form');
  if (form) {
    var fieldIds = ['name', 'contactInfo', 'intent', 'message'];
    var fields = fieldIds.map(function (id) {
      return document.getElementById(id);
    }).filter(Boolean);
    var errorBox = document.getElementById('form-error');
    var statusBox = document.getElementById('form-status');
    var statusLink = document.getElementById('form-status-link');

    var requiredMessages = {
      name: '请填写您的称呼。',
      contactInfo: '请填写您的联系方式（手机、微信或邮箱）。',
      intent: '请选择合作意向。',
      message: '请填写您想了解的内容。'
    };

    var validateField = function (field) {
      var value = field.value.trim();
      var message = '';
      if (!value) {
        message = requiredMessages[field.id] || '请填写此项内容。';
      } else if (field.id === 'contactInfo' && value.length < 5) {
        message = '请填写有效的联系方式（手机、微信或邮箱）。';
      } else if (field.id === 'message' && value.length < 5) {
        message = '请至少填写 5 个字，方便我们了解您的需求。';
      }

      if (message) {
        field.classList.add('is-invalid');
        field.setAttribute('aria-invalid', 'true');
        return message;
      }
      field.classList.remove('is-invalid');
      field.removeAttribute('aria-invalid');
      return '';
    };

    fields.forEach(function (field) {
      var handleEdit = function () {
        field.classList.remove('is-invalid');
        field.removeAttribute('aria-invalid');
        if (errorBox) errorBox.hidden = true;
        if (statusBox) statusBox.hidden = true;
      };
      field.addEventListener('input', handleEdit);
      field.addEventListener('change', handleEdit);
    });

    form.addEventListener('submit', function (event) {
      event.preventDefault();
      if (errorBox) errorBox.hidden = true;
      if (statusBox) statusBox.hidden = true;

      var firstInvalid = null;
      var firstMessage = '';
      fields.forEach(function (field) {
        var message = validateField(field);
        if (message && !firstInvalid) {
          firstInvalid = field;
          firstMessage = message;
        }
      });

      if (firstInvalid) {
        if (errorBox) {
          errorBox.textContent = firstMessage;
          errorBox.hidden = false;
        }
        firstInvalid.focus();
        return;
      }

      if (!siteConfig.email) {
        if (errorBox) {
          errorBox.textContent = '联系邮箱尚未配置，暂时无法生成咨询邮件，请稍后再试。';
          errorBox.hidden = false;
        }
        return;
      }

      var nameField = document.getElementById('name');
      var contactField = document.getElementById('contactInfo');
      var intentField = document.getElementById('intent');
      var messageField = document.getElementById('message');
      var name = nameField ? nameField.value.trim() : '';
      var contactInfo = contactField ? contactField.value.trim() : '';
      var intent = intentField ? intentField.value : '';
      var message = messageField ? messageField.value.trim() : '';

      var subject = '【康联智和官网咨询】' + intent + ' - ' + name;
      var bodyLines = [
        '您好，康联智和：',
        '',
        '姓名 / 称呼：' + name,
        '联系方式：' + contactInfo,
        '合作意向：' + intent,
        '',
        '想了解的内容：',
        message,
        '',
        '（本邮件由康联智和官网咨询表单生成）'
      ];
      var mailto = 'mailto:' + siteConfig.email +
        '?subject=' + encodeURIComponent(subject) +
        '&body=' + encodeURIComponent(bodyLines.join('\r\n'));

      if (statusLink) statusLink.href = mailto;
      if (statusBox) {
        statusBox.hidden = false;
        window.requestAnimationFrame(function () {
          statusBox.scrollIntoView({
            block: 'nearest',
            behavior: prefersReducedMotion() ? 'auto' : 'smooth'
          });
        });
      }

      try {
        window.location.href = mailto;
      } catch (error) {
        // 即使无法唤起邮件客户端，页面上的备用链接仍可使用。
      }
    });
  }

  /* ------------------------------------------------------------------
     10. 页脚年份
     ------------------------------------------------------------------ */
  var yearEl = document.getElementById('current-year');
  if (yearEl) {
    yearEl.textContent = String(new Date().getFullYear());
  }
})();
