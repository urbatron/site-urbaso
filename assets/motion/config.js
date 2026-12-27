// Настройки тестовой страницы. false выключает эффект. После правок обновите страницу.
window.URBA_MOTION = {
  enabled: true,         // все сцены
  automatic: true,       // один раз при просмотре блока
  waitMs: 1350,          // задержка после последнего движения страницы
  speed: 0.5,            // 0.5 = вдвое медленнее; 1 = исходный темп
  mobile: true,          // на экранах уже 768 px
  scenes: {
    logo: true,          // «Логотип чуть побольше»
    tape: true,          // скотч и рука
    ruler: true,         // Дизайн
    graph: true,         // Аналитика
    eggs: true,          // пасхалки услуг
    direct: true,        // Директ
    crm: true,           // договоры
    clip: true,          // отдел продаж
    coffee: true,        // след чашки
    price: true          // лупа
  }
};
