const STORAGE_KEY = 'barber_appointments_v1';
const OPEN_HOUR = 9;
const CLOSE_HOUR = 19;

const form = document.getElementById('appointmentForm');
const list = document.getElementById('appointmentsList');
const statusBox = document.getElementById('statusBox');

let reminderTimeouts = [];

function getAppointments() {
  return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
}

function saveAppointments(appointments) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(appointments));
}

function formatDate(dateString) {
  const date = new Date(dateString);
  return new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short'
  }).format(date);
}

function isOpenNow(now = new Date()) {
  const day = now.getDay();
  if (day === 0) return false;
  const hour = now.getHours();
  return hour >= OPEN_HOUR && hour < CLOSE_HOUR;
}

function renderStatus() {
  const open = isOpenNow();
  statusBox.className = `status-box ${open ? 'status-open' : 'status-closed'}`;
  statusBox.textContent = open
    ? `🟢 Aberto agora (das ${OPEN_HOUR}h às ${CLOSE_HOUR}h)`
    : `🔴 Fechado agora (abre às ${OPEN_HOUR}h)`;
}

function renderAppointments() {
  const appointments = getAppointments().sort((a, b) => new Date(a.dateTime) - new Date(b.dateTime));

  if (!appointments.length) {
    list.innerHTML = '<li>Nenhum horário marcado ainda.</li>';
    return;
  }

  list.innerHTML = appointments
    .map(
      (appointment) => `
      <li class="appointment-item">
        <strong>${appointment.clientName}</strong>
        <div><b>Data:</b> ${formatDate(appointment.dateTime)}</div>
        <div><b>Serviços:</b> ${appointment.services.join(', ')}</div>
      </li>
    `
    )
    .join('');
}

function showReminder(message) {
  if (Notification.permission === 'granted') {
    new Notification('Lembrete da Barbearia', { body: message });
  } else {
    alert(message);
  }
}

function clearScheduledReminders() {
  reminderTimeouts.forEach(clearTimeout);
  reminderTimeouts = [];
}

function scheduleReminders() {
  clearScheduledReminders();

  const appointments = getAppointments();
  const now = Date.now();

  appointments.forEach((appointment) => {
    const serviceTime = new Date(appointment.dateTime).getTime();
    const reminders = [
      { offset: 24 * 60 * 60 * 1000, label: '1 dia' },
      { offset: 60 * 60 * 1000, label: '1 hora' }
    ];

    reminders.forEach(({ offset, label }) => {
      const reminderTime = serviceTime - offset;
      const delay = reminderTime - now;
      if (delay > 0) {
        const timeoutId = setTimeout(() => {
          showReminder(
            `${appointment.clientName}, faltam ${label} para seu horário (${formatDate(
              appointment.dateTime
            )}) para: ${appointment.services.join(', ')}.`
          );
        }, delay);
        reminderTimeouts.push(timeoutId);
      }
    });
  });
}

async function requestNotificationPermission() {
  if (!('Notification' in window)) return;
  if (Notification.permission === 'default') {
    try {
      await Notification.requestPermission();
    } catch (_error) {
      // Ignora erro de permissão silenciosamente.
    }
  }
}

form.addEventListener('submit', (event) => {
  event.preventDefault();

  const clientName = document.getElementById('clientName').value.trim();
  const dateTime = document.getElementById('appointmentDateTime').value;
  const services = [...document.querySelectorAll('input[name="service"]:checked')].map(
    (checkbox) => checkbox.value
  );

  if (!services.length) {
    alert('Selecione pelo menos um serviço.');
    return;
  }

  const appointmentDate = new Date(dateTime);
  if (Number.isNaN(appointmentDate.getTime()) || appointmentDate.getTime() <= Date.now()) {
    alert('Escolha um horário futuro para o agendamento.');
    return;
  }

  const appointments = getAppointments();
  appointments.push({ clientName, dateTime, services });
  saveAppointments(appointments);

  form.reset();
  renderAppointments();
  scheduleReminders();
});

requestNotificationPermission();
renderStatus();
renderAppointments();
scheduleReminders();
setInterval(renderStatus, 60 * 1000);
