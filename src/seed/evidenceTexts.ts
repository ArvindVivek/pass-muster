// The 20 sample evidence pages of the fictional machine shop "Brightline Precision" (docs/design.md
// section 9). Data only, plus one helper that turns a text into Confluence storage format. The pages
// are fictional: the people, tools and numbers do not exist. Each text is 120 to 250 words and
// names who does what, with which tool, how often. Paragraphs are separated by a blank line.
import type { ReqId } from '../engine/types';

export interface EvidencePage {
  /** Stable slug. It is part of the kit external key, so never rename one after release. */
  id: string;
  title: string;
  /** The requirements this page is linked to when the sample company loads. */
  reqIds: ReqId[];
  /** True for the page the draft rule flags (the title starts with DRAFT). */
  draft?: boolean;
  text: string;
}

/**
 * Expands requirement numbers into canonical IDs. A spec is '3.1.9' or a range '3.1.1-7'
 * (the number after the dash replaces the last number). ids('AC', '3.1.1-3') is AC.L2-3.1.1 to 3.
 */
export function ids(family: string, ...specs: string[]): ReqId[] {
  const out: ReqId[] = [];
  for (const spec of specs) {
    const [from, to] = spec.split('-');
    const head = from!.slice(0, from!.lastIndexOf('.') + 1);
    const first = Number(from!.slice(from!.lastIndexOf('.') + 1));
    const last = to === undefined ? first : Number(to);
    for (let n = first; n <= last; n++) out.push(`${family}.L2-${head}${n}`);
  }
  return out;
}

const escapeXml = (s: string): string =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Confluence storage format: one escaped <p> per paragraph. */
export function toStorageFormat(text: string): string {
  return text
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter((p) => p.length > 0)
    .map((p) => `<p>${escapeXml(p)}</p>`)
    .join('');
}

export const EVIDENCE_PAGES: readonly EvidencePage[] = [
  {
    id: 'access-control-policy',
    title: 'Access control policy',
    reqIds: ids('AC', '3.1.1-7'),
    text: `Brightline Precision lets only approved people and approved devices reach company systems. Priya Raman, the IT manager, owns this policy and reviews it every January.

Every account comes from a ticket signed by the person's manager. Priya sets up the account in Microsoft Entra ID with one role (office, engineering, shop floor or administrator). Shop floor staff can open only the job tracker and the shared drawings folder. Engineers can also open the CAD vault. Nobody gets more than their role needs.

Duties are split so no one person controls a whole change: the manager requests access, a second manager approves it, and Priya creates the account. Dana Whitfield, not Priya, reviews the log of Priya's own admin actions.

Every flow of controlled information is on Priya's approved flow list: drawings move only between the CAD vault, the file server and the secure file share. Firewall rules block every other path, and Microsoft Purview blocks any email, upload or USB copy that carries a drawing outside unless Priya approved that flow in a ticket.

Administrator accounts are separate from daily accounts and used only to change systems. Entra ID blocks normal accounts from every admin function. Every admin action is recorded in the Wazuh audit log with the user, the action and the time, for Dana's weekly review.

Each quarter managers confirm the list of accounts and roles within five working days. Devices not on the company device list cannot sign in to the CAD vault or the file server.`,
  },
  {
    id: 'remote-access-standard',
    title: 'Remote access standard',
    // SC.L2-3.13.7 (no split tunneling) is also backed here. The design lists give 95 AI pairs; the
    // pinned count is 96, so one requirement has a second confirmed link, and this is the natural one.
    reqIds: [...ids('AC', '3.1.11-15', '3.1.17', '3.1.18'), ...ids('SC', '3.13.7')],
    text: `This standard covers anyone who works with company systems from outside the building. It is owned by Priya Raman, the IT manager.

Remote work happens only through the company VPN on the front firewall. A remote session ends after 15 minutes of no activity. Every remote connection goes through that one VPN gateway, so there is a single place to control and watch.

The VPN logs every connection with the user, time, device and address. Priya reviews the VPN log each Monday and follows up on anything odd, such as a sign-in from an unexpected country. All remote traffic is encrypted by the VPN. Split tunneling is turned off, so a laptop on the VPN cannot talk to the open internet and the shop network at the same time.

Only administrators with written approval from Priya, kept in the ticket system, may run privileged commands over a remote session.

The shop's own wireless network uses WPA3-Enterprise: each person signs in with their Entra ID account and all wireless traffic is encrypted. Guest wireless is a separate network with internet access only. Laptops may join an outside wireless network only with the VPN switched on.

Mobile devices may connect to company systems only if they are enrolled in Microsoft Intune. Entra ID conditional access checks enrollment at every sign-in to email, the file server and the VPN, and blocks any phone or tablet that is not enrolled.`,
  },
  {
    id: 'portable-storage-mobile',
    title: 'Portable storage and mobile devices',
    reqIds: [...ids('AC', '3.1.19', '3.1.21'), ...ids('MP', '3.8.7', '3.8.8')],
    text: `This page explains how Brightline Precision controls USB drives, external disks and mobile devices. Priya Raman, the IT manager, enforces it with Microsoft Intune.

USB storage is blocked on every company computer by an Intune policy. Priya can allow a single drive for a single job. To get one, the requester fills in a ticket that names the drive, its serial number and the person who owns it. Priya labels the drive with the owner's name and the date, and records it in the removable media register. A drive with no label or no owner is never plugged in. The shop lead, Marcus Webb, collects any unlabeled drive found in the building and hands it to Priya, who wipes it.

Company phones and tablets are enrolled in Intune. Intune turns on full-device encryption and a six-digit passcode, so any controlled information on a company mobile device is encrypted, and it can wipe a lost device remotely. Controlled files are not stored on personal devices.

Company drives may not be plugged into computers that belong to customers or visitors. If a customer needs a file, Priya sends it through the secure file share instead.`,
  },
  {
    id: 'public-website-content-review',
    title: 'Public website content review',
    reqIds: ids('AC', '3.1.20', '3.1.22'),
    text: `Brightline Precision runs a public marketing website and a customer portal. This page explains who may publish on them and how outside connections are approved.

Elena Ortiz, the office manager, is the only person who can publish on the public website. Before any post goes live, a second person reviews it. The reviewer checks that the post contains no drawings, part numbers, customer names or other controlled information. Marcus Webb, the shop lead, is the usual reviewer for photos, because shop floor pictures can show drawings on a monitor or a whiteboard. The reviewer initials the checklist in the ticket and Elena publishes.

Each quarter Elena and Priya Raman, the IT manager, re-read every page on the site and take down anything that should not be public. They record the date and the result in the same ticket queue.

Connections to outside systems, such as the customer portal, our bank and the cloud backup service, are on a short approved list that Priya keeps. A new outside service must be approved by Priya before anyone signs in with company accounts. The firewall blocks connections to services that are not on the list.`,
  },
  {
    id: 'audit-log-review',
    title: 'Audit log review procedure',
    reqIds: [...ids('AU', '3.3.2', '3.3.3'), ...ids('AU', '3.3.5-9')],
    text: `This procedure describes how Brightline Precision records and reviews activity on its systems. Priya Raman, the IT manager, runs it.

Windows servers, the VPN, the firewall and Microsoft Entra ID send their logs to a central log server running Wazuh. Each log line has the user name, the action and a time stamp. All systems get their time from the same internet time source, so the stamps line up and one person's actions can be followed across systems.

Every Monday morning Priya opens the Wazuh weekly report and reads the failed sign-ins, new accounts, changes to groups and changes to firewall rules. Wazuh joins related events into one alert, for example a failed sign-in followed by a success from another country. Priya can filter the report by user, system or date and can export it for an investigation. Once a year Priya reviews which events are logged and adds new ones when the systems change.

The logs and the Wazuh tools are protected from unauthorized access, change and deletion. Only Priya and her backup, Dana Whitfield, have accounts on the log server, so only they can read the logs, change Wazuh's settings or delete logs. Wazuh keeps the log files append-only, so a stored line cannot be edited, and each night the logs are copied to a read-only backup folder that nobody can change or delete.`,
  },
  {
    id: 'configuration-baselines',
    title: 'Configuration baselines',
    reqIds: ids('CM', '3.4.1-8'),
    text: `Brightline Precision keeps every company computer and server on a written baseline. Priya Raman, the IT manager, owns the baselines.

There is one baseline for office laptops, one for shop floor terminals and one for servers. Each lists the operating system version, the installed programs, the security settings and the open network ports. The baselines are stored in the configuration folder and applied through Microsoft Intune. A monthly Intune report shows any computer that has drifted from its baseline. Priya fixes drift within a week.

Changes follow a change ticket. The requester describes the change and the reason. Priya checks what it could affect, such as whether a new program opens a port or changes a setting on the baseline, and writes the result on the ticket. A second person, Dana Whitfield, approves it. Only Priya and Dana can change a baseline or install software on a server.

Computers run only the programs on the approved list. Anything not on the list is blocked by application control. Unused services and ports are switched off. Priya reviews the approved list and the open ports every quarter.`,
  },
  {
    id: 'account-password-standard',
    title: 'Account and password standard',
    reqIds: [...ids('IA', '3.5.1', '3.5.2', '3.5.4', '3.5.5'), ...ids('IA', '3.5.7-11')],
    text: `This standard says how people and devices prove who they are at Brightline Precision. Priya Raman, the IT manager, owns it.

Every person has one personal account in Microsoft Entra ID. Shared accounts are not allowed. Each company computer and server is also registered by name, so devices are identified too. User names follow the first-initial-last-name pattern. A user name is never given to a different person, and a disabled user name is kept on hold for at least five years before it could ever be reused.

Passwords must be at least 14 characters and mix upper case letters, lower case letters and numbers. When a password is changed, the new one must differ from the old one in at least four characters, and the system rejects any password from a known breach list. A person cannot reuse their last 24 passwords. Entra ID sends passwords only over encrypted connections and stores only a salted hash. The screen shows dots, not letters.

New accounts get a temporary password from Priya that must be changed at first sign-in and stops working after 24 hours. Sign-ins are replay resistant: Entra ID uses Kerberos and OAuth tokens with time stamps and one-time nonces, and the VPN uses TLS, so recorded sign-in traffic cannot be replayed.

Priya checks the password settings in Entra ID every quarter and writes the result in the quarterly checklist.`,
  },
  {
    id: 'incident-response-plan',
    title: 'Incident response plan',
    reqIds: ids('IR', '3.6.2', '3.6.3'),
    text: `This plan describes how Brightline Precision records, reports and practices handling security incidents. Priya Raman, the IT manager, leads the response team. Marcus Webb, the shop lead, and Elena Ortiz, the office manager, are the other two members.

Anyone who sees something odd, such as a strange email, a lost laptop or a locked-out file, tells Priya by phone or through the incident form on the intranet. Priya opens an incident ticket in the ticket system the same day. The ticket records what was reported, when, who looked at it, what was done and how it ended. Every incident is kept in the ticket system for at least three years.

If an incident may involve controlled information, Priya reports it to the Department of Defense within 72 hours through the DIBNet portal and tells the affected customer. Elena makes sure the report is filed and keeps a copy.

Once a year, in September, the team runs a tabletop exercise. Priya reads out a made-up scenario, the team walks through the steps, and Elena writes down what went wrong. Priya updates this plan within 30 days of each exercise.`,
  },
  {
    id: 'maintenance-procedure',
    title: 'Maintenance procedure',
    reqIds: ids('MA', '3.7.1-6'),
    text: `This procedure covers repairs and upkeep of company computers, network equipment and shop floor terminals. Priya Raman, the IT manager, owns it.

Every maintenance task has a ticket with the date, the equipment, the person doing the work and what was done. Priya approves the ticket first. Maintenance tools, such as diagnostic laptops and cable testers, are listed in the tool register. Priya inspects each one every six months, and any tool that is not on the register may not be connected to company equipment.

When a computer must leave the building for repair, Priya wipes the drive first, or removes it and keeps it locked in the server room. Any diagnostic software or media a technician brings, such as a USB stick or a disc, is scanned for malware by Priya on the standalone scanning laptop before it touches company equipment. She records the scan result on the ticket, and anything that fails the scan is refused.

Outside vendors that service equipment over the network use a remote session that Priya starts and watches. They sign in with a password and a one-time code, and Priya ends the session when the work is done.

Vendors who work in person never work alone. Marcus Webb or Priya stays with them the whole time. If a vendor must plug in their own laptop, the supervisor keeps it in view and does not leave the room.`,
  },
  {
    id: 'media-handling-disposal',
    title: 'Media handling and disposal',
    reqIds: [...ids('MP', '3.8.1-3'), ...ids('MP', '3.8.5', '3.8.6')],
    text: `This procedure covers paper, disks, tapes and any other media that hold company or customer information at Brightline Precision. Elena Ortiz, the office manager, and Priya Raman, the IT manager, share the work.

Paper drawings and printouts are kept in the locked drawing cabinet in the engineering office. Only the engineers and Elena have a key. Digital media, such as backup disks, are kept in the locked server room, and only Priya and Dana Whitfield have the code. Both locations are covered by the badge log.

When media is no longer needed, Priya wipes drives with a certified erase tool, or sends them to a shredding vendor that gives a certificate of destruction. Elena shreds paper in the office shredder and logs it. Priya records every disposal in the media log with the date, the item and the method.

Media that must leave the building, for example a backup disk taken to a safe-deposit box, travels in a locked case, and the drive is encrypted with BitLocker To Go using AES-256 before it leaves. Elena signs the media out and Priya signs it back in, so the log shows where every piece of media was and who had it.`,
  },
  {
    id: 'personnel-screening-exit',
    title: 'Personnel screening and exit',
    reqIds: ids('PS', '3.9.1', '3.9.2'),
    text: `This page describes how Brightline Precision checks new hires and what happens when someone leaves or changes jobs. Tom Haddad, the human resources lead, owns it.

Before a new employee gets any access, Tom runs a background check through the screening vendor. The check covers identity, criminal history and past employers. Tom records the result and the date in the personnel file. The offer letter says the job depends on a clean result. For jobs that handle controlled drawings, Tom also confirms that the person is eligible to work with export-controlled information.

When someone leaves, Tom starts the exit checklist on their last day, or earlier if the person is let go. Priya Raman, the IT manager, disables the account in Microsoft Entra ID the same day, and Tom collects badges, keys, laptop and any media. Marcus Webb checks the person's locker. A signed reminder of the confidentiality agreement is added to the file.

When someone changes jobs inside the company, Tom opens a ticket. Priya removes the old role and adds the new one within two working days, so the person does not keep access they no longer need.`,
  },
  {
    id: 'shop-floor-physical-security',
    title: 'Shop floor physical security',
    reqIds: [...ids('PE', '3.10.1', '3.10.2'), ...ids('PE', '3.10.4-6')],
    text: `This page describes how Brightline Precision protects the building and the rooms that hold company computers. Marcus Webb, the shop lead, owns it.

The front door and the shop floor entrance are locked outside working hours and open only with a staff badge. The server room and the engineering office have their own badge readers. Only people on the authorized list can open them. Marcus reviews that list with Priya Raman, the IT manager, every quarter and removes anyone who no longer needs a room.

Cameras cover the front door, the shop floor entrance and the server room corridor. The recordings are kept for 90 days on a recorder in the server room. The badge system keeps a log of every door entry, and Marcus reads the log on the first working day of each month and writes down anything unusual.

Badges and keys are issued and tracked by Marcus. A lost badge is turned off the same day. Master keys are kept in a locked box that only Marcus and Elena Ortiz can open.

Home offices are the only alternate work sites allowed. Nobody works with controlled information at hotels, client sites, airports or other public places. Staff who work from home reach controlled information only through the VPN on a company laptop with an encrypted drive, never print controlled drawings at home, and keep the laptop in a locked room or cabinet when not in use. Marcus checks each home worker's signed agreement every year.`,
  },
  {
    id: 'risk-assessment-2026',
    title: 'Risk assessment 2026',
    reqIds: ids('RA', '3.11.2', '3.11.3'),
    text: `This page records the 2026 vulnerability scanning and fixing work at Brightline Precision. Priya Raman, the IT manager, runs it.

Priya runs a Nessus scan of all servers, laptops, shop floor terminals and network devices on the first Tuesday of every month. She also runs a scan right after any major change, such as a new server or a firewall update. The scan results are saved in the scan folder with the date in the file name.

Each finding is rated critical, high, medium or low by the scanner. Priya opens a ticket for every critical and high finding. Critical findings must be fixed within 7 days and high findings within 30 days. Medium and low findings are fixed in the next monthly patch window. When a fix is not possible, for example on an old machine tool controller, Priya writes down the reason and the steps that reduce the exposure, such as moving the machine to its own network.

After a fix, Priya scans again and attaches the new result to the ticket to prove it worked. Dana Whitfield checks the ticket list at the end of each month, and Priya reports the open items at the quarterly management meeting.`,
  },
  {
    id: 'security-plan-assessments',
    title: 'Security plan and assessments',
    reqIds: ids('CA', '3.12.1-4'),
    text: `This page describes how Brightline Precision writes down, checks and improves its security controls. Priya Raman, the IT manager, keeps the system security plan. Gloria Nasser, the company owner, approves it.

The system security plan draws the system boundary (the office network, the shop floor network and the server room), lists every outside connection (the internet line, the VPN and the secure file share), and describes the systems that hold controlled information, the people who run them and how each of the 110 security requirements is met. Priya updates the plan every time a system changes and reviews it fully each January. Gloria signs the new version.

Each year in March, Priya and Dana Whitfield assess every requirement against the plan. They record whether each one is met, and they keep notes on how they checked. Anything that is not met goes into the fix plan, which is a list of the work items in the SECFIX Jira project. Each item has an owner and a due date.

Priya reviews the fix plan every month and reports progress to Gloria. Controls are also watched all year through the monthly vulnerability scan, the weekly log review and the quarterly account review, so problems are found between the yearly assessments.`,
  },
  {
    id: 'network-boundary-standard',
    title: 'Network boundary standard',
    reqIds: ids('SC', '3.13.1-7'),
    text: `This standard describes how the Brightline Precision network is divided and watched. Priya Raman, the IT manager, owns it.

The network has four zones: the office network, the engineering network that holds controlled drawings, the shop floor network for machine tools, and a guest zone that has only internet access. A firewall sits between every zone and the internet. The firewall denies all traffic by default, and Priya adds a rule only for a written business reason. She reviews every rule each quarter and removes unused ones.

The firewall's intrusion detection watches traffic at the edge of each zone. Alerts go to Wazuh and Priya reads them every Monday. A public web server, if needed, lives in its own zone and cannot reach the engineering network.

Administrators use a separate management network and separate accounts, so everyday user tasks stay apart from system administration. To stop information leaking through shared resources, engineering servers run on their own hosts and do not share memory or disks with other zones, and the hypervisor clears memory and disk space before reusing it. Laptops on the VPN cannot reach the open internet and the shop network at the same time, because split tunneling is turned off.

Security is designed in: before any new system is built, Priya writes a design review that places it in a zone, follows least privilege and defense in depth, and lists its firewall rules. She keeps the network diagram current in the system security plan.`,
  },
  {
    id: 'encryption-session-standard',
    title: 'Encryption and session standard',
    reqIds: [...ids('SC', '3.13.8-10'), ...ids('SC', '3.13.12-16')],
    text: `This standard describes how Brightline Precision protects information while it moves and while it is stored. Priya Raman, the IT manager, owns it.

All traffic between company systems uses TLS 1.2 or newer; plain connections are off. The firewall and servers end every network connection when its session ends or after 30 idle minutes. Session authenticity is protected: each TLS session checks the server certificate, and sign-in tokens are signed, expire, and cannot be reused, so sessions cannot be faked or hijacked.

Priya generates keys in Azure Key Vault, distributes them only through the vault, rotates them yearly, and destroys retired keys there. Each step goes in the key log. Only Priya and Dana Whitfield can reach the keys.

Laptop and server drives, controlled drawings and nightly backups are encrypted with BitLocker.

Collaborative devices (meeting-room cameras, microphones, speakerphones and laptop webcams) cannot be turned on remotely; Intune blocks remote activation, and a light shows when one is on.

Mobile code is controlled: macros, scripts, Java and browser add-ons run only if signed and on Priya's approved list, enforced by Intune and Defender.

Voice over IP calls use the cloud phone system, limited to company staff and encrypted. Priya monitors its call logs monthly and reviews its settings twice a year.`,
  },
  {
    id: 'malware-patching-procedure',
    title: 'Malware and patching procedure',
    reqIds: ids('SI', '3.14.1-7'),
    text: `This procedure describes how Brightline Precision keeps computers free of malware and up to date. Priya Raman, the IT manager, owns it.

Microsoft Defender runs on every company computer and server. It updates its definitions at least every four hours and it scans each computer fully once a week. Defender also scans every email attachment and every downloaded file as it arrives. A computer that shows an infection is taken off the network until Priya has cleaned it.

Operating system and program updates are rolled out through Microsoft Intune on the second Tuesday of every month. Priya first installs them on two test machines, and if all is well, on everyone else within a week. Critical security fixes are installed within seven days. The Intune report shows which computers are behind, and Priya follows up with the user.

Priya subscribes to the vendor security bulletins for the products we use and to the CISA alert list. She reads them each morning and opens a ticket when one applies to us.

The firewall's intrusion detection checks all inbound and outbound traffic against attack signatures, such as known malware addresses, port scans and large uploads to unknown sites, and sends alerts to Wazuh within minutes. Wazuh also flags unauthorized use, such as logins by unknown users, at odd hours or from blocked countries, and use of programs not on the approved list. Priya reviews these alerts every morning and opens a ticket for each one.`,
  },
  {
    id: 'security-awareness-training-record',
    title: 'Security awareness training record',
    reqIds: ids('AT', '3.2.2', '3.2.3'),
    text: `This is the training record for Brightline Precision. Tom Haddad, the human resources lead, keeps it, and Priya Raman, the IT manager, writes the courses.

Every new employee completes a 45-minute security course in their first week, before they get a company account. All staff repeat the course every January. Tom marks the completion date next to each name in the training spreadsheet and sends reminders to anyone who is late. Anyone more than 30 days late loses access to the file server until the course is done.

Some jobs have extra training that fits the job. Administrators, which means Priya and Dana Whitfield, take a two-day course on securing servers each year. Engineers who handle controlled drawings get a one-hour session on marking, storing and sending drawings. Shop floor staff get a 20-minute session on tailgating at doors, unknown visitors and found USB drives.

The course also teaches how to spot signs of an insider threat, such as someone copying large amounts of drawings, asking for access they do not need, or working at odd hours without a reason. People are told to report concerns to Tom or Priya, and reports can be made without giving a name.

In 2026 all 80 employees completed the course by January 31.`,
  },
  {
    id: 'draft-security-training-policy',
    title: 'DRAFT Security training policy',
    reqIds: ids('AT', '3.2.1'),
    draft: true,
    text: `DRAFT. This policy has not been approved. Do not rely on it until the draft label is removed.

Brightline Precision intends to make sure that managers, system administrators and users of company systems understand the security risks of their work and know the rules that apply to them. This policy is meant to set out how that will be done.

The company will provide security awareness training to employees. The training will cover the main threats, the rules for handling drawings and customer information, and how to report a problem. The company will decide later how often the training should happen and which jobs need extra courses.

Priya Raman, the IT manager, is expected to prepare the course material. Tom Haddad, the human resources lead, is expected to keep records of who has taken part. The shop lead, Marcus Webb, may help by giving staff time to attend.

Open points still to be decided: how long each session will be, what happens to people who do not finish, who approves the final version, and when the first sessions will be held. These points will be settled before the policy is issued.

Draft prepared by the IT manager for review by the owner.`,
  },
  {
    id: 'office-moves-2026',
    title: 'Office moves 2026',
    reqIds: ids('RA', '3.11.1'),
    text: `Elena Ortiz, the office manager, is planning the desk moves for the second half of 2026. This page tells everyone where they will sit and where to park while the work goes on.

Starting in August, the sales team moves from the back corner to the desks by the front window. The two engineers who sit near the loading dock move to the quiet room next to the break room. Each person gets a new desk, a chair and a small locker. Elena will label every desk with a name card and hand out the new locker keys on Monday morning.

The front parking lot is being repaved in September. Until it reopens, staff should park in the gravel lot behind the building or along Mill Street. Please leave the spaces next to the loading dock free for delivery trucks. Marcus Webb, the shop lead, has marked a walking path with orange cones.

We will reassess the risk of desk moves before the parking lot reopens. If a move causes a problem, such as a desk blocking a walkway, tell Elena and she will adjust the layout.

Please take plants and personal items home on Friday. The movers will not pack them. There is a small risk that loose items get lost in the move, so label your boxes.`,
  },
];

/** The sentence the demo video quotes. The weak page must contain it exactly. */
export const OFFICE_MOVES_SENTENCE = 'We will reassess the risk of desk moves before the parking lot reopens.';
