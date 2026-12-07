const setClock = () => {
  const d = document;
  const $hours = d.querySelectorAll('.hour');
  const $minutes = d.querySelectorAll('.minutes');

  const updateTime = () => {
    const now = new Date();
    const options = { hour: '2-digit', minute: '2-digit', hour12: false };
    const timeString = now.toLocaleTimeString('it-IT', options);

    const [hours, minutes] = timeString.split(':');

    $hours.forEach((el) => (el.textContent = hours));
    $minutes.forEach((el) => (el.textContent = minutes));
  };

  updateTime();
  setInterval(updateTime, 1000);
};

export default setClock;
