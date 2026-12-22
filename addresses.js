// The addresses a phone can use for this computer, the most likely one first.
const PRIVATE = /^(10(\.\d+){3}|192\.168(\.\d+){2}|172\.(1[6-9]|2\d|3[01])(\.\d+){2})$/;
const VIRTUAL = /^(vEthernet|docker|br-|veth|virbr|utun|tun|tap|wg|ppp)|VirtualBox|VMware|WSL|OpenVPN|WireGuard|Tailscale|ZeroTier|NordLynx|Proton|Hamachi|\bVPN\b/i, HOME = /wi-?fi|wlan|wlp|^en\d|^eth|ethernet/i;
// A VPN with an unknown name still shows itself: it has no hardware address, or a network of one.
const doubt = (name, a) => (/^(00:?){6}$/.test(a.mac || '') || a.netmask === '255.255.255.255' ? 2 : 0) + (HOME.test(name) ? 0 : 1);
const addresses = (cards, only) => Object.entries(cards).flatMap(([name, list]) => (list || []).filter(a => a.family === 'IPv4' && PRIVATE.test(a.address) && (only ? a.address === only : !VIRTUAL.test(name))).map(a => [doubt(name, a), a.address]))
  .sort((a, b) => a[0] - b[0]).map(a => a[1]);
module.exports = { PRIVATE, addresses };
