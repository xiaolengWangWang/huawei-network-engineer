import DefaultTheme from "vitepress/theme";
import PacketFlowPoster from "./components/PacketFlowPoster.vue";
import "./custom.css";

export default {
  extends: DefaultTheme,
  enhanceApp({ app }) {
    app.component("PacketFlowPoster", PacketFlowPoster);
  }
};
