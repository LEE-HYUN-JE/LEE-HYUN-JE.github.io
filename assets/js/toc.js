(function () {
  // ===== TOC Generation =====
  var tocNav = document.getElementById('tocNav');
  var tocSidebar = document.getElementById('tocSidebar');

  if (tocNav && tocSidebar) {
    var headings = document.querySelectorAll('.post-content h2, .post-content h3, .post-content h4');

    if (headings.length === 0) {
      tocSidebar.style.display = 'none';
    } else {
      var ul = document.createElement('ul');

      headings.forEach(function (heading, i) {
        // Assign ID if missing
        if (!heading.id) {
          heading.id = 'heading-' + i;
        }

        var li = document.createElement('li');
        var tag = heading.tagName.toLowerCase();
        li.className = 'toc-' + tag;

        var a = document.createElement('a');
        a.href = '#' + heading.id;
        a.textContent = heading.textContent;

        a.addEventListener('click', function (e) {
          e.preventDefault();
          var target = document.getElementById(heading.id);
          if (target) {
            window.scrollTo({
              top: target.getBoundingClientRect().top + window.scrollY - 96,
              behavior: 'smooth'
            });
          }
        });

        li.appendChild(a);
        ul.appendChild(li);
      });

      tocNav.appendChild(ul);

      // ===== Active TOC highlight on scroll =====
      var tocLinks = tocNav.querySelectorAll('a');

      function updateActiveToc() {
        var scrollY = window.scrollY + 110;
        var activeIndex = 0;

        headings.forEach(function (heading, i) {
          if (heading.getBoundingClientRect().top + window.scrollY <= scrollY) {
            activeIndex = i;
          }
        });

        tocLinks.forEach(function (link, i) {
          link.classList.toggle('toc-active', i === activeIndex);
        });
      }

      window.addEventListener('scroll', updateActiveToc, { passive: true });
      updateActiveToc();
    }
  }

  // ===== Scroll Buttons =====
  var scrollTopBtn = document.getElementById('scrollTop');
  var scrollBottomBtn = document.getElementById('scrollBottom');

  if (scrollTopBtn) {
    scrollTopBtn.addEventListener('click', function () {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  if (scrollBottomBtn) {
    scrollBottomBtn.addEventListener('click', function () {
      window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
    });
  }

  // ===== Home sidebar tag filter =====
  var sidebarBtns = document.querySelectorAll('.sidebar-tag-btn');
  var tagBtns = document.querySelectorAll('.tag-btn');
  var postItems = document.querySelectorAll('.post-list-item');

  function filterByTag(tag) {
    postItems.forEach(function (item) {
      var tags = (item.dataset.tags || '').split(',').map(function (t) { return t.trim(); });
      if (tag === 'all' || tags.includes(tag)) {
        item.style.display = '';
      } else {
        item.style.display = 'none';
      }
    });

    sidebarBtns.forEach(function (btn) {
      btn.classList.toggle('active', btn.dataset.tag === tag);
    });

    tagBtns.forEach(function (btn) {
      btn.classList.toggle('active', btn.dataset.tag === tag);
    });
  }

  sidebarBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      filterByTag(btn.dataset.tag);
    });
  });
}());