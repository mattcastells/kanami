import 'react-native-gesture-handler';
import { registerRootComponent } from 'expo';

import App from './App';
import { registerKanjiWidget } from './src/features/widget/kanjiWidgetPlatform';

// registerRootComponent calls AppRegistry.registerComponent('main', () => App);
// It also ensures that whether you load the app in Expo Go or in a native build,
// the environment is set up appropriately
registerRootComponent(App);

// Widget de kanji (solo Android; en web/iOS es un no-op). Va acá y no en App: el
// sistema lo corre en un headless task, sin abrir la app.
registerKanjiWidget();
