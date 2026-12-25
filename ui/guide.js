import {show} from './modal.js'

export function guide(app) {
  show('Simulator guide','help',`
    <div id="tutorial-preferences"></div>
    <h3>Build a network</h3><p>Use Add node, then drag the device into place. Select it to edit its name and IPv4 prefix. Select the cable tool, choose RJ45 or fiber, then tap two devices. Select a cable to change its jacks or remove it.</p><h3>Ports and VLANs</h3><p>Click a hardware jack to watch received (RX) and sent (TX) packets. In cable mode, drag between two jacks, click each end, or turn on Ports for a larger picker. Use Gi1–24 for RJ45 and SFP 1–2 for fiber on a switch. Match access VLAN IDs to pass traffic or use a trunk between switches.</p>
    <h3>Inspect and defend</h3><p>Packets follow the shortest connected path from a gateway to a server. Select a moving packet or a log row to inspect it. The firewall evaluates the first matching rule on arrival. Pause to plan your changes.</p>
    <p>Run a scenario for 60 seconds. Stop 80% of threats and deliver 80% of regular traffic. Earn 15 points per threat blocked and 6 per normal delivery. Each missed threat costs 25 points and each false block costs 20.</p>
    <p>Ranks start at D. Reach C at 300 points, B at 900, A at 1,800 and S at 3,000.</p>
    <h3>Simulation model</h3><p>All events are local samples. Throughput represents traffic batches in the past second. Latency is the average modeled delivery delay. Animation slows each hop for inspection. Address prefixes define CIDR ranges for rules. Links determine reachability. HTTP and SQLi have separate labels, and ARP uses a bridged model.</p>
    <h3>Shortcuts</h3><dl><dt>Select / Pan / Cable</dt><dd>V / H / C</dd><dt>Add node / Fit</dt><dd>A / F</dd><dt>Pause or resume</dt><dd>P</dd><dt>Zoom</dt><dd>+ / − or pinch</dd><dt>Cancel</dt><dd>Esc</dd></dl>`)
  app.tutorial.preferences()
}
