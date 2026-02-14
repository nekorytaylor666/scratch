"""
Instagram video downloader using Instaloader.
Takes a username and output directory as arguments.
Downloads up to 10 most recent video posts, outputs JSON to stdout.
Public profiles only, no login required.
"""

import json
import os
import sys
from datetime import datetime, timezone

import instaloader


def download_videos(username: str, output_dir: str) -> dict:
    loader = instaloader.Instaloader(
        download_pictures=False,
        download_videos=True,
        download_video_thumbnails=False,
        download_geotags=False,
        download_comments=False,
        save_metadata=False,
        compress_json=False,
        quiet=True,
        dirname_pattern=output_dir,
        filename_pattern="{shortcode}",
    )

    try:
        profile = instaloader.Profile.from_username(loader.context, username)
    except instaloader.exceptions.ProfileNotExistsException:
        return {
            "success": False,
            "error": {
                "code": "PROFILE_NOT_FOUND",
                "message": f"Profile '{username}' not found",
            },
        }
    except instaloader.exceptions.ConnectionException as e:
        if "rate" in str(e).lower() or "429" in str(e):
            return {
                "success": False,
                "error": {
                    "code": "RATE_LIMITED",
                    "message": "Instagram rate limit reached. Try again later.",
                },
            }
        return {
            "success": False,
            "error": {"code": "SCRAPER_ERROR", "message": str(e)},
        }

    if profile.is_private:
        return {
            "success": False,
            "error": {
                "code": "PRIVATE_PROFILE",
                "message": f"Profile '{username}' is private",
            },
        }

    os.makedirs(output_dir, exist_ok=True)

    videos = []
    count = 0

    try:
        for post in profile.get_posts():
            if count >= 10:
                break

            if not post.is_video:
                continue

            try:
                loader.download_post(post, target="")
            except Exception:
                continue

            # Find the downloaded video file
            video_path = os.path.join(output_dir, f"{post.shortcode}.mp4")
            if not os.path.exists(video_path):
                continue

            videos.append(
                {
                    "filePath": video_path,
                    "shortcode": post.shortcode,
                    "caption": (post.caption or "")[:500],
                    "likes": post.likes,
                    "comments": post.comments,
                    "timestamp": post.date_utc.isoformat(),
                }
            )
            count += 1

    except instaloader.exceptions.ConnectionException as e:
        if "rate" in str(e).lower() or "429" in str(e):
            return {
                "success": False,
                "error": {
                    "code": "RATE_LIMITED",
                    "message": "Instagram rate limit reached. Try again later.",
                },
            }
        return {
            "success": False,
            "error": {"code": "SCRAPER_ERROR", "message": str(e)},
        }

    if not videos:
        return {
            "success": True,
            "videos": [],
        }

    return {
        "success": True,
        "videos": videos,
    }


if __name__ == "__main__":
    if len(sys.argv) < 3:
        print(
            json.dumps(
                {
                    "success": False,
                    "error": {
                        "code": "SCRAPER_ERROR",
                        "message": "Usage: python download_instagram_videos.py <username> <output_dir>",
                    },
                }
            )
        )
        sys.exit(1)

    target_username = sys.argv[1].lstrip("@")
    target_output_dir = sys.argv[2]
    result = download_videos(target_username, target_output_dir)
    print(json.dumps(result))
