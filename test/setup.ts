import { GlobalRegistrator } from '@happy-dom/global-registrator'
import { registerSvelteTestPlugin } from './svelte-plugin.ts'

// A real origin so history.pushState and focus work in tests.
GlobalRegistrator.register({ url: 'http://localhost/' })
registerSvelteTestPlugin()
