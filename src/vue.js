// Vue 3 wrapper for <geo-tagger>. Needs Vue 3 (peer dependency) and a bundler.
//
//   import { GeoTagger } from 'terrastamp/vue';
//   <GeoTagger offline :timer="3" :caption="[{ text: 'Site 4', style: 'title' }]"
//              @stamped="r => upload(r.blob, r.fileName)" style="height:100vh" />
//
// If you use <geo-tagger> directly in Vue templates instead, tell Vue it's a custom element:
// compilerOptions.isCustomElement = tag => tag === 'geo-tagger'.

import { defineComponent, h, ref, watch, onMounted, onBeforeUnmount } from 'vue';
import './element.js';

const ATTRS = ['googleMapsKey', 'mapType', 'timer', 'facing', 'brandingLabel', 'brandingFooter', 'fileSuffix', 'lang',
  'stampFields', 'stampPosition', 'stampScale', 'dateFormat', 'clock', 'format', 'quality', 'fenceMode', 'fenceDwell', 'maxAccuracy', 'coordFormat'];
const BOOLS = ['offline', 'noUpload', 'noShare', 'settingsButton', 'noBranding', 'noExif', 'hash'];
const OBJS = ['caption', 'places', 'fences', 'note', 'branding', 'options'];
const EVENTS = { 'geotag-stamped': 'stamped', 'geotag-download': 'download', 'geotag-error': 'error', 'geotag-settings': 'settings', 'geotag-timerchange': 'timerchange', 'geotag-fence': 'fence' };
const kebab = s => s.replace(/[A-Z]/g, c => '-' + c.toLowerCase());

export const GeoTagger = defineComponent({
  name: 'GeoTagger',
  props: {
    ...Object.fromEntries(ATTRS.map(k => [k, { type: [String, Number], default: undefined }])),
    ...Object.fromEntries(BOOLS.map(k => [k, { type: Boolean, default: false }])),
    ...Object.fromEntries(OBJS.map(k => [k, { type: null, default: undefined }]))
  },
  emits: Object.values(EVENTS),
  setup(props, { emit, expose }) {
    const el = ref(null);
    const subs = [];
    const push = () => OBJS.forEach(k => { if (el.value && props[k] !== undefined) el.value[k] = props[k]; });
    onMounted(() => {
      push();
      Object.entries(EVENTS).forEach(([type, name]) => {
        const fn = e => emit(name, e.detail, e);
        el.value.addEventListener(type, fn); subs.push(() => el.value && el.value.removeEventListener(type, fn));
      });
    });
    onBeforeUnmount(() => subs.forEach(off => off()));
    watch(() => OBJS.map(k => props[k]), push, { deep: true });
    expose({ element: el });
    return () => {
      const attrs = { ref: el };
      ATTRS.forEach(k => { if (props[k] !== undefined && props[k] !== null) attrs[kebab(k)] = String(props[k]); });
      BOOLS.forEach(k => { if (props[k]) attrs[kebab(k)] = ''; });
      return h('geo-tagger', attrs);
    };
  }
});

export default GeoTagger;
