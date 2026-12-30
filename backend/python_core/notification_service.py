"""
Dedicated High-Reliability Push Notification & Instant Delivery Service.
Handles:
  - High-priority FCM chat message push (including Admin @all mute-bypass)
  - High-priority Incoming Voice/Video Call Ring push
  - Instant delivery receipt (✓✓) sync when recipient has data enabled
  - Offline notification queue for background polling fallback
"""

import time
from typing import Dict, List, Optional

from firebase_admin import db, messaging
from fcm_notifier import init_firebase_admin


def _collect_user_tokens(uid: str) -> List[str]:
    tokens: List[str] = []
    if not init_firebase_admin():
        return tokens
    try:
        user_node = db.reference(f"users/{uid}").get() or {}
        if isinstance(user_node, dict):
            single = user_node.get("fcmToken")
            if isinstance(single, str) and single.strip():
                tokens.append(single.strip())
            multi = user_node.get("fcmTokens")
            if isinstance(multi, dict):
                for tok in multi.values():
                    if isinstance(tok, str) and tok.strip() and tok.strip() not in tokens:
                        tokens.append(tok.strip())
    except Exception as exc:
        print(f"[notif] token lookup failed for {uid}: {exc}")
    return tokens


def _enqueue_poll_notification(uid: str, payload: Dict):
    if not init_firebase_admin():
        return
    try:
        db.reference(f"notificationQueue/{uid}").push(
            {
                **payload,
                "ts": int(time.time() * 1000),
            }
        )
    except Exception as exc:
        print(f"[notif] queue write failed for {uid}: {exc}")


def send_high_priority_chat_push(
    room_id: str,
    room_name: str,
    sender_id: str,
    sender_name: str,
    sender_dp: str,
    text: str,
    mentions: Optional[List[str]] = None,
    bypass_mute_for_mentions: bool = True,
    is_all_mention: bool = False,
    message_id: str = "",
):
    """Sends instant high-priority FCM push to all non-blocked room participants."""
    if not init_firebase_admin():
        return {"sent": 0, "reason": "firebase_not_initialized"}

    mentions_lower = {m.strip().lower().lstrip("@") for m in (mentions or []) if m}
    try:
        room = db.reference(f"rooms/{room_id}").get() or {}
    except Exception:
        room = {}

    members = room.get("members") or {}
    if not isinstance(members, dict):
        members = {}

    # Also support direct 1-on-1 rooms encoded as dm_uidA_uidB
    if not members and room_id.startswith("dm_"):
        parts = room_id.split("_")
        if len(parts) >= 3:
            members = {parts[1]: True, parts[2]: True}

    sent_count = 0
    for target_uid in list(members.keys()):
        if not target_uid or target_uid == sender_id:
            continue

        # Respect recipient's block list — never notify if recipient blocked sender
        try:
            blocked = db.reference(f"users/{target_uid}/blockedUsers/{sender_id}").get()
            if blocked:
                continue
        except Exception:
            pass

        # Respect mute unless mentioned or admin @all
        is_muted = False
        try:
            is_muted = bool(db.reference(f"users/{target_uid}/mutedRooms/{room_id}").get())
        except Exception:
            pass

        target_username = ""
        try:
            target_username = str(db.reference(f"users/{target_uid}/username").get() or "").strip().lower().lstrip("@")
        except Exception:
            pass

        is_mentioned = is_all_mention or (target_username and target_username in mentions_lower)
        if is_muted and not (bypass_mute_for_mentions and is_mentioned):
            continue

        title = f"{sender_name} • {room_name}" if room.get("type") in ("group", "channel") else sender_name
        if is_all_mention:
            title = f"📢 @all — {title}"
        body = (text or "New media message")[:180]

        _enqueue_poll_notification(
            target_uid,
            {
                "type": "chat",
                "roomId": room_id,
                "title": title,
                "body": body,
                "senderId": sender_id,
                "senderDp": sender_dp or "",
            },
        )

        tokens = _collect_user_tokens(target_uid)
        for tok in tokens:
            try:
                msg = messaging.Message(
                    token=tok,
                    notification=messaging.Notification(
                        title=title,
                        body=body,
                        image=sender_dp if (sender_dp and sender_dp.startswith("http")) else None,
                    ),
                    data={
                        "type": "chat",
                        "roomId": str(room_id),
                        "messageId": str(message_id or ""),
                        "recipientUid": str(uid),
                        "pushType": "chat_message",
                        "senderId": str(sender_id),
                        "senderName": str(sender_name),
                        "isAllMention": "1" if is_all_mention else "0",
                    },
                    android=messaging.AndroidConfig(
                        priority="high",
                        notification=messaging.AndroidNotification(
                            sound="default",
                            channel_id="lumina_chat_high",
                            tag=room_id,
                        ),
                    ),
                    apns=messaging.APNSConfig(
                        headers={"apns-priority": "10"},
                        payload=messaging.APNSPayload(
                            aps=messaging.Aps(sound="default", badge=1, content_available=True)
                        ),
                    ),
                    webpush=messaging.WebpushConfig(
                        headers={"Urgency": "high", "TTL": "3600"},
                        notification=messaging.WebpushNotification(
                            title=title,
                            body=body,
                            icon=sender_dp or "./assets/icon-192.png",
                            tag=room_id,
                        ),
                    ),
                )
                messaging.send(msg)
                sent_count += 1
            except Exception as exc:
                print(f"[notif] FCM chat push error for {target_uid}: {exc}")

    return {"sent": sent_count}


def send_incoming_call_push(
    call_id: str,
    target_uid: str,
    caller_id: str,
    caller_name: str,
    caller_dp: str,
    call_type: str = "voice",
):
    """Sends urgent high-priority push notification to ring a user's phone for an incoming call."""
    if not init_firebase_admin():
        return {"sent": 0}

    # Check if recipient blocked caller
    try:
        if db.reference(f"users/{target_uid}/blockedUsers/{caller_id}").get():
            return {"sent": 0, "blocked": True}
    except Exception:
        pass

    label = "Incoming Video Call" if call_type == "video" else "Incoming Voice Call"
    _enqueue_poll_notification(
        target_uid,
        {
            "type": "incoming_call",
            "callId": call_id,
            "callType": call_type,
            "title": caller_name,
            "body": label,
            "callerId": caller_id,
            "callerDp": caller_dp or "",
        },
    )

    sent = 0
    for tok in _collect_user_tokens(target_uid):
        try:
            msg = messaging.Message(
                token=tok,
                notification=messaging.Notification(
                    title=f"{caller_name}",
                    body=f"📞 {label}",
                    image=caller_dp if (caller_dp and caller_dp.startswith("http")) else None,
                ),
                data={
                    "type": "incoming_call",
                    "callId": str(call_id),
                    "recipientUid": str(target_uid),
                    "pushType": "incoming_call",
                    "callType": str(call_type),
                    "callerId": str(caller_id),
                    "callerName": str(caller_name),
                },
                android=messaging.AndroidConfig(priority="high"),
                apns=messaging.APNSConfig(
                    headers={"apns-priority": "10"},
                    payload=messaging.APNSPayload(
                        aps=messaging.Aps(sound="default", content_available=True)
                    ),
                ),
                webpush=messaging.WebpushConfig(headers={"Urgency": "high", "TTL": "60"}),
            )
            messaging.send(msg)
            sent += 1
        except Exception as exc:
            print(f"[notif] Call push error for {target_uid}: {exc}")

    return {"sent": sent}


def acknowledge_delivery_receipt(room_id: str, message_id: str, recipient_uid: str):
    """Marks a message as delivered (double tick ✓✓) immediately in Firebase RTDB."""
    if not init_firebase_admin():
        return False
    try:
        db.reference(f"messages/{room_id}/{message_id}/deliveredBy/{recipient_uid}").set(
            int(time.time() * 1000)
        )
        return True
    except Exception as exc:
        print(f"[notif] delivery ack error: {exc}")
        return False
