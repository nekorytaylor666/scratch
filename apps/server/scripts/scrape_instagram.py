"""
Instagram profile scraper using Instaloader.
Takes a username as argument, outputs JSON to stdout.
Public profiles only, no login required.
"""

import json
import sys
from datetime import datetime, timezone

import instaloader


def scrape_profile(username: str) -> dict:
    loader = instaloader.Instaloader(
        download_pictures=False,
        download_videos=False,
        download_video_thumbnails=False,
        download_geotags=False,
        download_comments=False,
        save_metadata=False,
        compress_json=False,
        quiet=True,
    )

    try:
        profile = instaloader.Profile.from_username(loader.context, username)
    except instaloader.exceptions.ProfileNotExistsException:
        return {
            "success": False,
            "error": {"code": "PROFILE_NOT_FOUND", "message": f"Profile '{username}' not found"},
        }
    except instaloader.exceptions.ConnectionException as e:
        if "rate" in str(e).lower() or "429" in str(e):
            return {
                "success": False,
                "error": {"code": "RATE_LIMITED", "message": "Instagram rate limit reached. Try again later."},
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

    # Fetch last 12 posts
    posts = []
    all_likes = []
    all_comments = []
    all_hashtags: dict[str, int] = {}
    post_timestamps = []

    try:
        for i, post in enumerate(profile.get_posts()):
            if i >= 12:
                break

            hashtags = list(post.caption_hashtags) if post.caption_hashtags else []
            for tag in hashtags:
                all_hashtags[tag] = all_hashtags.get(tag, 0) + 1

            likes = post.likes
            comments = post.comments
            all_likes.append(likes)
            all_comments.append(comments)
            post_timestamps.append(post.date_utc)

            posts.append(
                {
                    "caption": (post.caption or "")[:500],
                    "likes": likes,
                    "comments": comments,
                    "timestamp": post.date_utc.isoformat(),
                    "hashtags": hashtags,
                }
            )
    except instaloader.exceptions.ConnectionException as e:
        if "rate" in str(e).lower() or "429" in str(e):
            return {
                "success": False,
                "error": {"code": "RATE_LIMITED", "message": "Instagram rate limit reached. Try again later."},
            }
        return {
            "success": False,
            "error": {"code": "SCRAPER_ERROR", "message": str(e)},
        }

    # Compute metrics
    avg_likes = sum(all_likes) / len(all_likes) if all_likes else 0
    avg_comments = sum(all_comments) / len(all_comments) if all_comments else 0
    engagement_rate = ((avg_likes + avg_comments) / profile.followers * 100) if profile.followers > 0 else 0

    # Posts per week
    posts_per_week = 0.0
    if len(post_timestamps) >= 2:
        date_range = (post_timestamps[0] - post_timestamps[-1]).days
        if date_range > 0:
            posts_per_week = round(len(post_timestamps) / date_range * 7, 2)

    # Top hashtags sorted by frequency
    top_hashtags = [tag for tag, _ in sorted(all_hashtags.items(), key=lambda x: x[1], reverse=True)[:20]]

    # Content themes from hashtags (top categories)
    content_themes = top_hashtags[:8]

    return {
        "success": True,
        "data": {
            "username": profile.username,
            "fullName": profile.full_name,
            "bio": profile.biography,
            "profilePicUrl": profile.profile_pic_url,
            "followers": profile.followers,
            "following": profile.followees,
            "mediaCount": profile.mediacount,
            "isPrivate": profile.is_private,
            "isVerified": profile.is_verified,
            "engagementRate": round(engagement_rate, 4),
            "avgLikes": round(avg_likes, 2),
            "avgComments": round(avg_comments, 2),
            "postsPerWeek": posts_per_week,
            "topHashtags": top_hashtags,
            "contentThemes": content_themes,
            "recentPosts": posts,
        },
    }


if __name__ == "__main__":
    if len(sys.argv) < 2:
        print(
            json.dumps(
                {
                    "success": False,
                    "error": {"code": "SCRAPER_ERROR", "message": "Usage: python scrape_instagram.py <username>"},
                }
            )
        )
        sys.exit(1)

    target_username = sys.argv[1].lstrip("@")
    result = scrape_profile(target_username)
    print(json.dumps(result))
