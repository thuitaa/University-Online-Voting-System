// public/js/main.js

// ---------- Toast popups (auto-disappear) ----------
function showToast(message, type = 'success') {
  const container = document.getElementById('toast-container');
  if (!container || !message) return;
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.textContent = message;
  container.appendChild(toast);
  setTimeout(() => toast.remove(), 4200);
}

document.addEventListener('DOMContentLoaded', () => {
  const successMsg = document.body.dataset.flashSuccess;
  const errorMsg = document.body.dataset.flashError;
  if (successMsg) showToast(successMsg, 'success');
  if (errorMsg) showToast(errorMsg, 'error');

  // ---------- Ballot selection highlighting ----------
  document.querySelectorAll('.ballot-choices').forEach(group => {
    group.querySelectorAll('.ballot-choice').forEach(choice => {
      const radio = choice.querySelector('input[type="radio"]');
      choice.addEventListener('click', () => {
        if (radio.disabled) return;
        group.querySelectorAll('.ballot-choice').forEach(c => c.classList.remove('selected'));
        radio.checked = true;
        choice.classList.add('selected');
      });
    });
  });

  // Confirm before casting a vote — deliberate friction so no one votes by accident
  document.querySelectorAll('form.vote-form').forEach(form => {
    form.addEventListener('submit', (e) => {
      const picked = form.querySelector('input[type="radio"]:checked');
      if (!picked) {
        e.preventDefault();
        showToast('Chagua mgombea kwanza (please select a candidate first).', 'error');
        return;
      }
      const ok = confirm('Umehakikisha? Confirm your choice — your vote cannot be changed once submitted, and it is recorded anonymously.');
      if (!ok) e.preventDefault();
    });
  });

  // ---------- Basic client-side form validation with popups ----------
  document.querySelectorAll('form[data-validate]').forEach(form => {
    form.addEventListener('submit', (e) => {
      let valid = true;
      let firstError = '';

      form.querySelectorAll('[required]').forEach(field => {
        if (!field.value || (field.type === 'checkbox' && !field.checked)) {
          valid = false;
          firstError = firstError || `Please fill in: ${field.getAttribute('data-label') || field.name}`;
          field.style.borderColor = 'var(--flag-red)';
        } else {
          field.style.borderColor = '';
        }
      });

      const pw = form.querySelector('[name="password"]');
      const cpw = form.querySelector('[name="confirm_password"]');
      if (pw && cpw && pw.value !== cpw.value) {
        valid = false;
        firstError = 'Passwords do not match.';
        cpw.style.borderColor = 'var(--flag-red)';
      }

      if (!valid) {
        e.preventDefault();
        showToast(firstError || 'Please check the highlighted fields.', 'error');
      }
    });
  });

  // ---------- Admin dashboard tabs ----------
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.tab;
      document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById(target).classList.add('active');
    });
  });

  // ---------- File input preview (candidate photo) ----------
  const photoInput = document.querySelector('input[name="photo"]');
  const photoPreview = document.getElementById('photo-preview');
  if (photoInput && photoPreview) {
    photoInput.addEventListener('change', () => {
      const file = photoInput.files[0];
      if (!file) return;
      if (file.size > 5 * 1024 * 1024) {
        showToast('Photo must be under 5MB.', 'error');
        photoInput.value = '';
        return;
      }
      const reader = new FileReader();
      reader.onload = (e) => { photoPreview.src = e.target.result; photoPreview.style.display = 'block'; };
      reader.readAsDataURL(file);
    });
  }
});
