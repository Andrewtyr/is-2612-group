const common = 'https://altag.ru/sveden/common';
const achievements = 'https://altag.ru/about/achievements';
const report = 'https://altag.ru/storage/pdf/c16691d036abf23941a6b0a6f0b784bd.pdf#page=3';
const professionalitet = 'https://altag.ru/abiture/professionalitat';

const historical = (slide, source) => ({ eyebrow: 'ИСТОРИЯ АКАДЕМИИ', design: 'academy', transition: 'fade', ...slide, note: `Источник: ${source}` });
const question = (slide, source) => historical({ timeSeconds: 30, points: 100, speedBonusPercent: 0, showPoints: true, ...slide }, source);

export const academyHistoryMaterial = {
  title: 'История Алтайской академии гостеприимства',
  audience: 'Студенты и гости академии',
  description: 'Интерактивная хроника от основания предшественника в 1957 году до проекта «Профессионалитет» в 2022 году. Источники указаны в заметках к слайдам.',
  aspectRatio: '16:9',
  slides: [
    historical({ type: 'cover', title: 'История Алтайской академии гостеприимства', body: 'От техникума торговли до современной академии · 1957–2022' }, common),
    historical({ type: 'content', title: 'Начало истории: 1957 год', body: 'Предшественник академии начал работу в Барнауле.', bullets: ['В 1957 году открылся филиал Московского заочного техникума советской торговли.', 'Формальное создание самой академии произошло значительно позже — в 2014 году.'] }, `${common}; ${report}`),
    question({ type: 'quiz', title: 'В каком году начал работу предшественник академии?', options: ['1957', '1973', '1997', '2014'], correctIndex: 0 }, common),
    historical({ type: 'content', title: '1973: новый статус', body: 'Учебное заведение стало Барнаульским техникумом советской торговли.', bullets: ['Преобразование оформлено приказом Министерства торговли РСФСР от 21 марта 1973 года № 117.', 'История организации продолжилась под новым названием.'] }, report),
    historical({ type: 'content', title: '1997: торгово-экономический колледж', body: 'Барнаульский торгово-экономический техникум был преобразован в колледж.', bullets: ['Основание — приказ от 9 июля 1997 года № 361.', 'Именно Барнаульский торгово-экономический колледж стал базой для создания академии.'] }, `${report}; ${common}`),
    question({ type: 'multi-quiz', title: 'Какие названия носил предшественник академии?', options: ['Филиал Московского заочного техникума советской торговли', 'Барнаульский техникум советской торговли', 'Барнаульский торгово-экономический колледж', 'Алтайский государственный университет'], correctIndices: [0, 1, 2] }, `${common}; ${report}`),
    historical({ type: 'content', title: '9 июля 2014 года: создание академии', body: 'Алтайская академия гостеприимства создана на базе Барнаульского торгово-экономического колледжа.', bullets: ['Решение принято постановлением Администрации Алтайского края от 9 июля 2014 года № 319.', '1957 год — начало истории предшественника; 2014 год — дата создания академии.'] }, common),
    question({ type: 'quiz', title: 'Когда была создана Алтайская академия гостеприимства?', options: ['9 июля 2014 года', '21 марта 1973 года', '9 июля 1997 года', '1 сентября 2022 года'], correctIndex: 0 }, common),
    historical({ type: 'content', title: '2015: объединение учебных заведений', body: 'В состав академии вошли три организации Барнаула.', bullets: ['Барнаульский лицей общественного питания.', 'Барнаульский техникум сервиса и дизайна одежды.', 'Барнаульский техникум индустрии питания и сферы обслуживания.'] }, common),
    question({ type: 'multi-quiz', title: 'Какие организации присоединились в 2015 году?', options: ['Барнаульский лицей общественного питания', 'Барнаульский техникум сервиса и дизайна одежды', 'Барнаульский техникум индустрии питания и сферы обслуживания', 'Алтайский государственный университет'], correctIndices: [0, 1, 2] }, common),
    historical({ type: 'content', title: '2015: филиал в Белокурихе', body: 'Академия расширила присутствие за пределами Барнаула.', bullets: ['В Белокурихе начал работу филиал академии.', 'Это событие отмечено в официальной хронике достижений.'] }, achievements),
    historical({ type: 'content', title: '2019: пять мастерских', body: 'На средства гранта созданы современные учебные мастерские.', bullets: ['Технологии моды.', 'Поварское дело и ресторанный сервис.', 'Администрирование отеля и туризм.'] }, achievements),
    question({ type: 'quiz', title: 'Какое направление было среди мастерских 2019 года?', options: ['Администрирование отеля', 'Авиастроение', 'Горное дело', 'Судостроение'], correctIndex: 0 }, achievements),
    historical({ type: 'content', title: '2022: «Профессионалитет»', body: 'Академия получила грант на создание образовательно-производственного кластера лёгкой промышленности.', bullets: ['Проект реализуется в рамках федеральной программы «Профессионалитет».', 'Опорным работодателем кластера выступила группа компаний БТК.'] }, `${achievements}; ${professionalitet}`),
    historical({ type: 'leaderboard', title: 'Итоги: история академии', body: 'Посмотрите, кто лучше всех запомнил ключевые даты и события.' }, `${common}; ${achievements}; ${report}`),
  ],
};

export function ensureAcademyHistoryMaterial(store, materialStore) {
  const owner = store.listUsers().find((user) => user.role === 'admin' && !user.deletedAt);
  if (!owner) return null;
  const exists = [false, true].some((archived) => materialStore.listForOwner(owner.id, archived).some((item) => item.title === academyHistoryMaterial.title));
  return exists ? null : materialStore.create(academyHistoryMaterial, owner.id);
}

