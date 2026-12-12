import { defineConfig } from "vite";
import { resolve } from "node:path";

function adjustFileFallbackForDist() {
  return {
    name: "adjust-file-fallback-for-dist",
    apply: "build",
    enforce: "post",
    transformIndexHtml(html) {
      return html
        .replace('__HDS_OFFLINE_PREFIX__="../offline-pages/"', '__HDS_OFFLINE_PREFIX__="../../offline-pages/"')
        .replace('__HDS_OFFLINE_PREFIX__="./offline-pages/"', '__HDS_OFFLINE_PREFIX__="../offline-pages/"');
    },
  };
}

export default defineConfig({
  base: "./",
  plugins: [adjustFileFallbackForDist()],
  build: {
    rollupOptions: {
      input: {
        home: resolve(__dirname, "index.html"),
        hcia_index: resolve(__dirname, "hcia/index.html"),
        hcip_index: resolve(__dirname, "hcip/index.html"),
        hcie_index: resolve(__dirname, "hcie/index.html"),
        runbooks_index: resolve(__dirname, "runbooks/index.html"),
        posters_index: resolve(__dirname, "posters/index.html"),
        doc_schema: resolve(__dirname, "guides/doc-schema.html"),
        topic_tcpip_arp: resolve(__dirname, "hcia/tcpip-fundamentals.html"),
        topic_vlan: resolve(__dirname, "hcia/vlan-and-vlanif.html"),
        topic_stp_lacp: resolve(__dirname, "hcia/stp-and-link-aggregation.html"),
        topic_routing_basics: resolve(__dirname, "hcia/routing-basics.html"),
        topic_dhcp: resolve(__dirname, "hcia/dhcp-dora-relay.html"),
        topic_acl_nat: resolve(__dirname, "hcia/access-security-and-services.html"),
        topic_ipv6_ndp: resolve(__dirname, "hcia/ipv6-wlan-wan.html"),
        topic_ospf: resolve(__dirname, "hcip/ospfv2-adjacency-lsdb.html"),
        topic_isis: resolve(__dirname, "hcip/isis-routing.html"),
        topic_bgp: resolve(__dirname, "hcip/bgp-path-and-policy.html"),
        topic_route_control: resolve(__dirname, "hcip/route-control.html"),
        topic_vrrp_bfd: resolve(__dirname, "hcip/campus-high-availability.html"),
        topic_qos_diffserv: resolve(__dirname, "hcip/qos-engineering.html"),
        topic_multicast_pim: resolve(__dirname, "hcip/multicast.html"),
        topic_mpls: resolve(__dirname, "hcie/mpls-bgp-vpn-labels.html"),
        topic_vxlan: resolve(__dirname, "hcie/vxlan-evpn-fabric.html"),
        topic_srv6: resolve(__dirname, "hcie/sr-and-srv6.html"),
        topic_netconf_telemetry: resolve(__dirname, "hcie/automation-and-nextgen.html"),
        topic_cutover_tshoot: resolve(__dirname, "hcie/troubleshooting-and-cutover.html"),
      },
    },
  },
});
