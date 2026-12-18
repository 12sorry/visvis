import type { Locale } from '../types/data';

export interface Translations {
  appName: string;
  tagline: string;
  views: {
    graph: string;
    tree: string;
    table: string;
  };
  actions: {
    import: string;
    export: string;
    tools: string;
    uploadFile: string;
    loadUrl: string;
    samples: string;
    format: string;
    minify: string;
    sortKeys: string;
    undo: string;
    redo: string;
    copy: string;
    copied: string;
    clear: string;
    hideEditor: string;
    showEditor: string;
    fitView: string;
    centerRoot: string;
    rotateLayout: string;
    expandAll: string;
    collapseDeep: string;
    toggleGrid: string;
    toggleMinimap: string;
    shareLink: string;
    downloadSource: string;
    exportSvg: string;
    exportPng: string;
    exportJpeg: string;
    exportCsv: string;
    close: string;
    apply: string;
    cancel: string;
    delete: string;
    add: string;
    focusSubtree: string;
    exitFocus: string;
    inspectNode: string;
    copyPath: string;
    copyPointer: string;
    copyJson: string;
  };
  editor: {
    valid: string;
    invalid: string;
    empty: string;
    line: string;
    col: string;
    nodesCount: string;
    sizeLabel: string;
    dropHint: string;
    formatSwitchConverted: string;
  };
  search: {
    placeholder: string;
    noMatches: string;
    prev: string;
    next: string;
  };
  node: {
    root: string;
    object: string;
    array: string;
    items: string;
    keys: string;
    doubleClickHint: string;
    addField: string;
    addItem: string;
    newKeyPlaceholder: string;
    newValuePlaceholder: string;
    autoCollapsedNotice: string;
  };
  inspector: {
    title: string;
    path: string;
    pointer: string;
    type: string;
    properties: string;
    rawSnippet: string;
    noSelection: string;
    valueTypeAuto: string;
  };
  table: {
    searchRows: string;
    key: string;
    type: string;
    value: string;
    emptyTable: string;
    rowsCount: string;
    nestedHint: string;
  };
  toolsModal: {
    title: string;
    jsonpathTab: string;
    codegenTab: string;
    jsonpathPlaceholder: string;
    presets: string;
    matches: string;
    highlightInGraph: string;
    useAsData: string;
    queryError: string;
    targetLanguage: string;
    rootTypeName: string;
  };
  urlModal: {
    title: string;
    subtitle: string;
    urlPlaceholder: string;
    fetchButton: string;
    loading: string;
    corsHint: string;
    fetchError: string;
  };
  exportModal: {
    title: string;
    visualTab: string;
    convertTab: string;
    format: string;
    background: string;
    bgTheme: string;
    bgLight: string;
    bgDark: string;
    bgTransparent: string;
    preview: string;
    downloadImage: string;
    targetFormat: string;
    downloadConverted: string;
    emptyCanvas: string;
  };
  samples: {
    microservices: string;
    kubernetes: string;
    catalog: string;
    metrics: string;
    config: string;
  };
  toasts: {
    copied: string;
    shareCopied: string;
    fileLoaded: string;
    urlLoaded: string;
    exported: string;
    formatted: string;
    minified: string;
    sorted: string;
    updatedNode: string;
    invalidUrl: string;
  };
  support: {
    buttonTitle: string;
    modalTitle: string;
    description: string;
    networkLabel: string;
    addressLabel: string;
    openWallet: string;
    networkWarning: string;
  };
}

export const translations: Record<Locale, Translations> = {
  ru: {
    appName: 'VisVis',
    tagline: 'Визуальный редактор структур данных',
    views: {
      graph: 'Граф',
      tree: 'Дерево',
      table: 'Таблица',
    },
    actions: {
      import: 'Импорт',
      export: 'Экспорт',
      tools: 'Инструменты',
      uploadFile: 'Загрузить файл',
      loadUrl: 'Загрузить по URL',
      samples: 'Примеры данных',
      format: 'Форматировать',
      minify: 'Сжать',
      sortKeys: 'Сортировать ключи',
      undo: 'Отменить',
      redo: 'Повторить',
      copy: 'Копировать',
      copied: 'Скопировано',
      clear: 'Очистить',
      hideEditor: 'Скрыть редактор',
      showEditor: 'Показать редактор',
      fitView: 'Вместить граф',
      centerRoot: 'К корню',
      rotateLayout: 'Повернуть схему',
      expandAll: 'Раскрыть все',
      collapseDeep: 'Свернуть глубокие',
      toggleGrid: 'Сетка',
      toggleMinimap: 'Миникарта',
      shareLink: 'Скопировать ссылку',
      downloadSource: 'Скачать файл',
      exportSvg: 'Экспорт SVG',
      exportPng: 'Экспорт PNG (2x)',
      exportJpeg: 'Экспорт JPEG',
      exportCsv: 'Экспорт CSV',
      close: 'Закрыть',
      apply: 'Применить',
      cancel: 'Отмена',
      delete: 'Удалить',
      add: 'Добавить',
      focusSubtree: 'Фокус на ветке',
      exitFocus: 'Выйти из фокуса',
      inspectNode: 'Инспектор узла',
      copyPath: 'Копировать JSONPath',
      copyPointer: 'Копировать Pointer',
      copyJson: 'Копировать JSON',
    },
    editor: {
      valid: 'Валидно',
      invalid: 'Ошибка синтаксиса',
      empty: 'Пусто',
      line: 'Стр',
      col: 'Кол',
      nodesCount: 'узлов',
      sizeLabel: 'Размер',
      dropHint: 'Перетащите файл JSON, YAML, XML, CSV, TOML или JSONL сюда',
      formatSwitchConverted: 'Конвертировано в',
    },
    search: {
      placeholder: 'Поиск по ключам и значениям (Ctrl+F)...',
      noMatches: '0 совпадений',
      prev: 'Предыдущий',
      next: 'Следующий',
    },
    node: {
      root: 'Корень',
      object: 'Объект',
      array: 'Массив',
      items: 'эл.',
      keys: 'кл.',
      doubleClickHint: 'Двойной клик для правки',
      addField: 'Добавить поле',
      addItem: 'Добавить элемент',
      newKeyPlaceholder: 'Имя ключа',
      newValuePlaceholder: 'Значение (auto / "текст")',
      autoCollapsedNotice: 'Глубокие ветки автосвёрнуты для скорости',
    },
    inspector: {
      title: 'Инспектор узла',
      path: 'JSONPath',
      pointer: 'JSON Pointer',
      type: 'Тип',
      properties: 'Свойства и элементы',
      rawSnippet: 'Фрагмент JSON',
      noSelection: 'Выберите узел на диаграмме',
      valueTypeAuto: 'Автоопределение (число, bool, null, строка)',
    },
    table: {
      searchRows: 'Фильтр по строкам и полям...',
      key: 'Ключ',
      type: 'Тип',
      value: 'Значение',
      emptyTable: 'Нет табличных данных для отображения',
      rowsCount: 'строк',
      nestedHint: 'Вложенный узел — клик для фокуса',
    },
    toolsModal: {
      title: 'Инструменты разработчика',
      jsonpathTab: 'Запросы JSONPath',
      codegenTab: 'Генератор типов и схем',
      jsonpathPlaceholder: 'Например: $.services[?(@.healthy == true)].name',
      presets: 'Готовые запросы',
      matches: 'Совпадения',
      highlightInGraph: 'Подсветить на графе',
      useAsData: 'Сделать текущими данными',
      queryError: 'Некорректное выражение JSONPath',
      targetLanguage: 'Целевой формат',
      rootTypeName: 'Имя корневого типа',
    },
    urlModal: {
      title: 'Загрузить данные по URL',
      subtitle: 'Укажите прямую ссылку на JSON, YAML, XML, CSV или TOML',
      urlPlaceholder: 'https://jsonplaceholder.typicode.com/users',
      fetchButton: 'Загрузить',
      loading: 'Загрузка...',
      corsHint: 'Запрос выполняется прямо из браузера — удалённый сервер должен разрешать CORS.',
      fetchError: 'Не удалось загрузить URL',
    },
    exportModal: {
      title: 'Экспорт и конвертация',
      visualTab: 'Изображение диаграммы',
      convertTab: 'Конвертация данных',
      format: 'Формат файла',
      background: 'Фон',
      bgTheme: 'Как в теме',
      bgLight: 'Светлый',
      bgDark: 'Тёмный',
      bgTransparent: 'Прозрачный',
      preview: 'Предпросмотр SVG',
      downloadImage: 'Скачать изображение',
      targetFormat: 'Целевой формат данных',
      downloadConverted: 'Скачать файл',
      emptyCanvas: 'На диаграмме нет узлов для экспорта',
    },
    samples: {
      microservices: 'Микросервисы (JSON)',
      kubernetes: 'Kubernetes (YAML)',
      catalog: 'Каталог товаров (XML)',
      metrics: 'Метрики сервисов (CSV)',
      config: 'Конфигурация (TOML)',
    },
    toasts: {
      copied: 'Скопировано в буфер обмена',
      shareCopied: 'Ссылка с данными скопирована в буфер',
      fileLoaded: 'Файл загружен',
      urlLoaded: 'Данные загружены по URL',
      exported: 'Экспорт выполнен',
      formatted: 'Код отформатирован',
      minified: 'Код сжат',
      sorted: 'Ключи отсортированы',
      updatedNode: 'Данные обновлены',
      invalidUrl: 'Введите корректный http/https URL',
    },
    support: {
      buttonTitle: 'Угостить кофе',
      modalTitle: 'Поддержать VisVis',
      description:
        'VisVis полностью бесплатен, без рекламы, подписок и ограничений, и работает локально в вашем браузере. Если инструмент сэкономил вам время — можно угостить автора кофе.',
      networkLabel: 'Сеть: TON (TON / USDT-TON)',
      addressLabel: 'Адрес кошелька TON',
      openWallet: 'Открыть в TON-кошельке',
      networkWarning:
        'Отправляйте только токены в сети The Open Network (TON или USDT в сети TON).',
    },
  },
  en: {
    appName: 'VisVis',
    tagline: 'Visual Data Diagram Studio',
    views: {
      graph: 'Graph',
      tree: 'Tree',
      table: 'Table',
    },
    actions: {
      import: 'Import',
      export: 'Export',
      tools: 'Tools',
      uploadFile: 'Upload file',
      loadUrl: 'Load from URL',
      samples: 'Sample presets',
      format: 'Format',
      minify: 'Minify',
      sortKeys: 'Sort keys',
      undo: 'Undo',
      redo: 'Redo',
      copy: 'Copy',
      copied: 'Copied',
      clear: 'Clear',
      hideEditor: 'Hide editor',
      showEditor: 'Show editor',
      fitView: 'Fit view',
      centerRoot: 'Center root',
      rotateLayout: 'Rotate layout',
      expandAll: 'Expand all',
      collapseDeep: 'Collapse deep',
      toggleGrid: 'Grid',
      toggleMinimap: 'Minimap',
      shareLink: 'Copy share link',
      downloadSource: 'Download file',
      exportSvg: 'Export SVG',
      exportPng: 'Export PNG (2x)',
      exportJpeg: 'Export JPEG',
      exportCsv: 'Export CSV',
      close: 'Close',
      apply: 'Apply',
      cancel: 'Cancel',
      delete: 'Delete',
      add: 'Add',
      focusSubtree: 'Focus subtree',
      exitFocus: 'Exit focus',
      inspectNode: 'Node inspector',
      copyPath: 'Copy JSONPath',
      copyPointer: 'Copy Pointer',
      copyJson: 'Copy JSON',
    },
    editor: {
      valid: 'Valid',
      invalid: 'Syntax error',
      empty: 'Empty',
      line: 'Ln',
      col: 'Col',
      nodesCount: 'nodes',
      sizeLabel: 'Size',
      dropHint: 'Drop a JSON, YAML, XML, CSV, TOML, or JSONL file here',
      formatSwitchConverted: 'Converted to',
    },
    search: {
      placeholder: 'Search keys and values (Ctrl+F)...',
      noMatches: '0 matches',
      prev: 'Previous',
      next: 'Next',
    },
    node: {
      root: 'Root',
      object: 'Object',
      array: 'Array',
      items: 'items',
      keys: 'keys',
      doubleClickHint: 'Double-click to edit',
      addField: 'Add field',
      addItem: 'Add item',
      newKeyPlaceholder: 'Key name',
      newValuePlaceholder: 'Value (auto / "text")',
      autoCollapsedNotice: 'Deep branches auto-collapsed for performance',
    },
    inspector: {
      title: 'Node Inspector',
      path: 'JSONPath',
      pointer: 'JSON Pointer',
      type: 'Type',
      properties: 'Properties & items',
      rawSnippet: 'JSON Snippet',
      noSelection: 'Select a node on the canvas',
      valueTypeAuto: 'Auto-typed (number, bool, null, string)',
    },
    table: {
      searchRows: 'Filter rows and fields...',
      key: 'Key',
      type: 'Type',
      value: 'Value',
      emptyTable: 'No tabular data to display',
      rowsCount: 'rows',
      nestedHint: 'Nested node — click to focus',
    },
    toolsModal: {
      title: 'Developer Tools',
      jsonpathTab: 'JSONPath Query',
      codegenTab: 'Types & Schema',
      jsonpathPlaceholder: 'Example: $.services[?(@.healthy == true)].name',
      presets: 'Sample queries',
      matches: 'Matches',
      highlightInGraph: 'Highlight in graph',
      useAsData: 'Use result as data',
      queryError: 'Invalid JSONPath expression',
      targetLanguage: 'Target language',
      rootTypeName: 'Root type name',
    },
    urlModal: {
      title: 'Load data from URL',
      subtitle: 'Enter a direct URL to JSON, YAML, XML, CSV, or TOML',
      urlPlaceholder: 'https://jsonplaceholder.typicode.com/users',
      fetchButton: 'Load',
      loading: 'Loading...',
      corsHint: 'Fetched directly in your browser — remote server must allow CORS.',
      fetchError: 'Failed to load URL',
    },
    exportModal: {
      title: 'Export & Convert',
      visualTab: 'Diagram Image',
      convertTab: 'Format Conversion',
      format: 'Image format',
      background: 'Background',
      bgTheme: 'Match theme',
      bgLight: 'Light',
      bgDark: 'Dark',
      bgTransparent: 'Transparent',
      preview: 'SVG Preview',
      downloadImage: 'Download image',
      targetFormat: 'Target data format',
      downloadConverted: 'Download file',
      emptyCanvas: 'No nodes on canvas to export',
    },
    samples: {
      microservices: 'Microservices (JSON)',
      kubernetes: 'Kubernetes (YAML)',
      catalog: 'Product Catalog (XML)',
      metrics: 'Service Metrics (CSV)',
      config: 'App Config (TOML)',
    },
    toasts: {
      copied: 'Copied to clipboard',
      shareCopied: 'Shareable URL copied to clipboard',
      fileLoaded: 'File loaded',
      urlLoaded: 'Data loaded from URL',
      exported: 'Export complete',
      formatted: 'Code formatted',
      minified: 'Code minified',
      sorted: 'Keys sorted',
      updatedNode: 'Data updated',
      invalidUrl: 'Enter a valid http/https URL',
    },
    support: {
      buttonTitle: 'Tip for a coffee',
      modalTitle: 'Support VisVis',
      description:
        'VisVis is 100% free, ad-free, unlimited, and runs locally in your browser. If it saved you time, feel free to tip for a coffee.',
      networkLabel: 'Network: TON (TON / USDT-TON)',
      addressLabel: 'TON Wallet Address',
      openWallet: 'Open in TON Wallet',
      networkWarning:
        'Please send only assets on The Open Network (TON or USDT on TON).',
    },
  },
};

export function detectInitialLocale(): Locale {
  if (typeof navigator !== 'undefined' && navigator.language.toLowerCase().startsWith('ru')) {
    return 'ru';
  }
  return 'en';
}
