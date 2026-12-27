# Draft of a new licence, not in force

The Long Tuesday is GPL-3.0-only today (`LICENSE`). This draft is for a later version: noncommercial use only, and no use by AI companies or for training AI. It takes effect only when all of these are done:

1. **Eric Bolton agrees in writing.** He wrote most of the code, and it can only be relicensed with him.
2. **RiTa is taken out, or its author gives another licence for it.** RiTa is GPL-3.0, and a game that ships with it cannot add limits like these or be closed source. The game uses it for three things: picking a word, "a" or "an", and plurals. All of it is in `engine/44-choose-the-words.js`.
3. **`LICENSE`, `package.json`, `README.md`, `ATTRIBUTION.md` and the credits page are changed together.**

Copies already published stay under GPL-3.0 for whoever has them. Later versions can be closed source: the owners are not bound by the licence they give to others.

This is not legal advice. Have a lawyer read part 2, which was written for this project.

## Part 1: the licence

The text below is PolyForm Noncommercial 1.0.0, unchanged.

---

# PolyForm Noncommercial License 1.0.0

<https://polyformproject.org/licenses/noncommercial/1.0.0>

## Acceptance

In order to get any license under these terms, you must agree to them as both strict obligations and conditions to all your licenses.

## Copyright License

The licensor grants you a copyright license for the software to do everything you might do with the software that would otherwise infringe the licensor's copyright in it for any permitted purpose.  However, you may only distribute the software according to [Distribution License](#distribution-license) and make changes or new works based on the software according to [Changes and New Works License](#changes-and-new-works-license).

## Distribution License

The licensor grants you an additional copyright license to distribute copies of the software.  Your license to distribute covers distributing the software with changes and new works permitted by [Changes and New Works License](#changes-and-new-works-license).

## Notices

You must ensure that anyone who gets a copy of any part of the software from you also gets a copy of these terms or the URL for them above, as well as copies of any plain-text lines beginning with `Required Notice:` that the licensor provided with the software.  For example:

> Required Notice: Copyright Yoyodyne, Inc. (http://example.com)

## Changes and New Works License

The licensor grants you an additional copyright license to make changes and new works based on the software for any permitted purpose.

## Patent License

The licensor grants you a patent license for the software that covers patent claims the licensor can license, or becomes able to license, that you would infringe by using the software.

## Noncommercial Purposes

Any noncommercial purpose is a permitted purpose.

## Personal Uses

Personal use for research, experiment, and testing for the benefit of public knowledge, personal study, private entertainment, hobby projects, amateur pursuits, or religious observance, without any anticipated commercial application, is use for a permitted purpose.

## Noncommercial Organizations

Use by any charitable organization, educational institution, public research organization, public safety or health organization, environmental protection organization, or government institution is use for a permitted purpose regardless of the source of funding or obligations resulting from the funding.

## Fair Use

You may have "fair use" rights for the software under the law. These terms do not limit them.

## No Other Rights

These terms do not allow you to sublicense or transfer any of your licenses to anyone else, or prevent the licensor from granting licenses to anyone else.  These terms do not imply any other licenses.

## Patent Defense

If you make any written claim that the software infringes or contributes to infringement of any patent, your patent license for the software granted under these terms ends immediately. If your company makes such a claim, your patent license ends immediately for work on behalf of your company.

## Violations

The first time you are notified in writing that you have violated any of these terms, or done anything with the software not covered by your licenses, your licenses can nonetheless continue if you come into full compliance with these terms, and take practical steps to correct past violations, within 32 days of receiving notice.  Otherwise, all your licenses end immediately.

## No Liability

***As far as the law allows, the software comes as is, without any warranty or condition, and the licensor will not be liable to you for any damages arising out of these terms or the use or nature of the software, under any kind of legal claim.***

## Definitions

The **licensor** is the individual or entity offering these terms, and the **software** is the software the licensor makes available under these terms.

**You** refers to the individual or entity agreeing to these terms.

**Your company** is any legal entity, sole proprietorship, or other kind of organization that you work for, plus all organizations that have control over, are under the control of, or are under common control with that organization.  **Control** means ownership of substantially all the assets of an entity, or the power to direct its management and policies by vote, contract, or otherwise.  Control can be direct or indirect.

**Your licenses** are all the licenses granted to you for the software under these terms.

**Use** means anything you do with the software requiring one of your licenses.

---

## Part 2: no AI

These terms are separate from the PolyForm licence and narrow what the licensors allow.

1. **No training.** Nobody may use the software, its text or its pictures to train, fine-tune, distil, test or benchmark a machine learning model, or put them in a dataset made for that.
2. **No use by AI companies.** No licence is given to a company that develops or sells general-purpose AI models, such as Anthropic, OpenAI, Google, Meta, Microsoft or xAI, to a company it controls or is controlled by, or to anyone acting for one of them.
3. **Text and data mining is reserved**, including under Article 4(3) of Directive (EU) 2019/790.
4. **Using an AI tool on a copy is allowed** for somebody who has a licence, as long as the tool's maker does not keep the material or train on it.
